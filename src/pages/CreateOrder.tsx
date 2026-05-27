import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Clock3,
  FileText,
  Image as ImageIcon,
  Info,
  Link as LinkIcon,
  Minus,
  Plus,
  Settings,
  Trash2,
  Upload,
  User,
  Wallet,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  APP_NAME,
  calculateEstimate,
  getDefaultPaymentMethod,
  getDefaultPrintSettings,
} from '../constants';
import {
  type DetectedColorModeCode,
  type FileScanResult,
  estimateStoredSubmissionScanSeconds,
  scanStoredSubmissionFiles,
  scanSubmissionFiles,
  type SubmissionScanResult,
} from '../lib/fileAnalysis';
import { uploadOrderAssets } from '../lib/orderAssets';
import { getGuestDeviceId } from '../lib/storage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useApp } from '../store';
import { CatalogOption, PaymentStatus, SubmissionFileEntry, SubmissionType, UserType } from '../types';
import { cn, formatCurrency } from '../utils';

const FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt';

function buildFileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function isWordDocumentName(fileName: string) {
  const normalized = fileName.trim().toLowerCase();
  return normalized.endsWith('.doc') || normalized.endsWith('.docx');
}

function summarizeSubmissionFiles(fileNames: string[]) {
  if (fileNames.length === 0) {
    return undefined;
  }

  if (fileNames.length === 1) {
    return fileNames[0];
  }

  return `${fileNames[0]} + ${fileNames.length - 1} more file${fileNames.length > 2 ? 's' : ''}`;
}

function summarizeLimitedFiles(fileNames: string[], limit = 2) {
  if (fileNames.length === 0) {
    return '';
  }

  if (fileNames.length <= limit) {
    return fileNames.join(', ');
  }

  return `${fileNames.slice(0, limit).join(', ')} + ${fileNames.length - limit} more`;
}

function getDetectedColorLabel(colorModeCode: DetectedColorModeCode) {
  if (colorModeCode === 'colored') {
    return 'Colored';
  }

  if (colorModeCode === 'bw') {
    return 'Black and White';
  }

  return 'Needs review';
}

function formatCountdown(seconds: number) {
  const safeSeconds = Math.max(0, seconds);
  const minutes = Math.floor(safeSeconds / 60);
  const remaining = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`;
}

function getInitialEstimatedSeconds(fileCount: number, pageCount?: number) {
  if (typeof pageCount !== 'number' || pageCount <= 0) {
    return 18;
  }

  const estimate = 10 + fileCount * 5 + pageCount * 4;
  return Math.max(10, Math.min(60, estimate));
}

type ScanReviewState = {
  colorDetected: boolean;
  colorModeCode: string;
  fileNames: string[];
  manualColorFiles: string[];
  manualPageFiles: string[];
  pageCount: number;
  pageDetected: boolean;
};

type UploadScanStatus = 'pending' | 'scanning' | 'scanned' | 'confirmed' | 'error';

type UploadFileScanState = {
  colorModeCode: DetectedColorModeCode;
  colorStatus: 'ready' | 'needs_review' | 'unavailable';
  fileName: string;
  pageCount?: number;
  pageCountStatus: 'ready' | 'needs_review' | 'unavailable';
  status: UploadScanStatus;
  warnings: string[];
};

function resolveReviewColorModeCode(
  result: SubmissionScanResult | null,
  currentColorModeCode: string,
  colorModes: CatalogOption[],
) {
  if (result?.colorStatus === 'ready' && result.colorModeCode && result.colorModeCode !== 'unknown') {
    const detected = colorModes.find((mode) => mode.code === result.colorModeCode);
    if (detected) {
      return detected.code;
    }
  }

  if (currentColorModeCode && colorModes.some((mode) => mode.code === currentColorModeCode)) {
    return currentColorModeCode;
  }

  return colorModes[0]?.code ?? '';
}

function buildScanReviewState(args: {
  colorModes: CatalogOption[];
  currentColorModeCode: string;
  fallbackPageCount: number;
  fileNames: string[];
  result: SubmissionScanResult | null;
}): ScanReviewState {
  const pageDetected =
    args.result?.pageCountStatus === 'ready' && typeof args.result.pageCount === 'number';
  const estimatedPageCount = args.result?.fileResults.reduce(
    (total, result) => total + (typeof result.pageCount === 'number' ? result.pageCount : 0),
    0,
  );
  const pageCount = pageDetected
    ? args.result?.pageCount ?? args.fallbackPageCount
    : typeof estimatedPageCount === 'number' && estimatedPageCount > 0
      ? estimatedPageCount
      : args.fallbackPageCount;
  const colorModeCode = resolveReviewColorModeCode(
    args.result,
    args.currentColorModeCode,
    args.colorModes,
  );

  return {
    colorDetected: Boolean(
      args.result?.colorStatus === 'ready' &&
      args.result?.colorModeCode &&
        args.result.colorModeCode !== 'unknown' &&
        colorModeCode,
    ),
    colorModeCode,
    fileNames: args.fileNames,
    manualColorFiles: args.result?.manualColorFiles ?? args.fileNames,
    manualPageFiles: args.result?.manualPageFiles ?? args.fileNames,
    pageCount: Math.max(1, pageCount),
    pageDetected,
  };
}

function primaryWarningFromResult(result: SubmissionScanResult | null) {
  if (!result) {
    return '';
  }

  return result.warnings[0] ?? '';
}

function buildSubmissionScanResultFromFileStates(fileStates: UploadFileScanState[]): SubmissionScanResult | null {
  if (fileStates.length === 0) {
    return null;
  }

  const fileResults: FileScanResult[] = fileStates.map((file) => ({
    colorModeCode: file.colorModeCode,
    colorStatus: file.colorStatus,
    fileName: file.fileName,
    pageCount: file.pageCount,
    pageCountStatus: file.pageCountStatus,
    warnings: file.warnings,
  }));

  const manualPageFiles = fileResults
    .filter((result) => result.pageCountStatus !== 'ready' || typeof result.pageCount !== 'number')
    .map((result) => result.fileName);
  const manualColorFiles = fileResults
    .filter((result) => result.colorStatus !== 'ready')
    .map((result) => result.fileName);
  const hasConfirmedColor = fileResults.some(
    (result) => result.colorStatus === 'ready' && result.colorModeCode === 'colored',
  );
  const hasKnownColorForAllFiles =
    fileResults.length > 0 &&
    fileResults.every((result) => result.colorStatus === 'ready' && result.colorModeCode !== 'unknown');
  const pageCount =
    manualPageFiles.length === 0
      ? fileResults.reduce((total, result) => total + (result.pageCount ?? 0), 0)
      : undefined;
  const warnings = Array.from(new Set(fileResults.flatMap((result) => result.warnings ?? [])));

  return {
    colorModeCode: hasConfirmedColor ? 'colored' : hasKnownColorForAllFiles ? 'bw' : 'unknown',
    colorStatus: fileResults.length === 0 ? 'unavailable' : manualColorFiles.length > 0 ? 'needs_review' : 'ready',
    fileResults,
    manualColorFiles,
    manualPageFiles,
    pageCount,
    pageCountStatus: fileResults.length === 0 ? 'unavailable' : manualPageFiles.length > 0 ? 'needs_review' : 'ready',
    warnings,
  };
}

function readNumericMetadata(metadata: Record<string, unknown> | undefined, key: string) {
  const value = metadata?.[key];
  return typeof value === 'number' ? value : undefined;
}

function readPriceRange(metadata: Record<string, unknown> | undefined) {
  const value = metadata?.priceRange;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const min = readNumericMetadata(value as Record<string, unknown>, 'min');
  const max = readNumericMetadata(value as Record<string, unknown>, 'max');
  if (typeof min === 'number' && typeof max === 'number') {
    return { max, min };
  }

  return null;
}

function readPaperSizeRate(option: CatalogOption | undefined, paperSizeCode: string) {
  const value = option?.metadata?.paperSizePricing;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return typeof option?.pricing?.perPage === 'number' ? option.pricing.perPage : undefined;
  }

  const rate = (value as Record<string, unknown>)[paperSizeCode];
  return typeof rate === 'number'
    ? rate
    : typeof option?.pricing?.perPage === 'number'
      ? option.pricing.perPage
      : undefined;
}

function getFinishingEstimateNote(
  option: CatalogOption | undefined,
  paperSizeCode: string,
  paperSizeLabel: string,
) {
  if (!option || option.code === 'none') {
    return '';
  }

  const paperSizeRate = readPaperSizeRate(option, paperSizeCode);
  if (typeof paperSizeRate === 'number' && paperSizeRate > 0) {
    return `${option.label} is estimated at ${formatCurrency(paperSizeRate)} per sheet for ${paperSizeLabel || 'this size'}.`;
  }

  if (typeof option.pricing?.perCopy === 'number' && option.pricing.perCopy > 0) {
    return `${option.label} is estimated at ${formatCurrency(option.pricing.perCopy)} per copy.`;
  }

  const priceRange = readPriceRange(option.metadata);
  if (priceRange) {
    return `Typical local rate: ${formatCurrency(priceRange.min)} to ${formatCurrency(priceRange.max)}.`;
  }

  return '';
}

export const CreateOrder = () => {
  const { addOrder, catalog, user } = useApp();
  const navigate = useNavigate();
  const defaultPaymentMethod = getDefaultPaymentMethod(catalog);
  const isCatalogReady =
    catalog.paperSizes.length > 0 &&
    catalog.colorModes.length > 0 &&
    catalog.printSides.length > 0 &&
    catalog.orientations.length > 0 &&
    catalog.finishingOptions.length > 0 &&
    catalog.paymentMethods.length > 0;
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [customerInfo, setCustomerInfo] = useState({
    contact: user?.contact || '',
    email: user?.email || '',
    name: user?.name || '',
  });

  const [submission, setSubmission] = useState<{
    files: File[];
    fileNames: string[];
    link?: string;
    note?: string;
    pageCount: number;
    storedFiles: SubmissionFileEntry[];
    type: SubmissionType;
  }>({
    fileNames: [],
    files: [],
    pageCount: 1,
    storedFiles: [],
    type: SubmissionType.FILE,
  });

  const [settings, setSettings] = useState(() => getDefaultPrintSettings(catalog));
  const [paymentMethodCode, setPaymentMethodCode] = useState(defaultPaymentMethod?.code ?? '');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const [isScanningFiles, setIsScanningFiles] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanResult, setScanResult] = useState<SubmissionScanResult | null>(null);
  const [scanReview, setScanReview] = useState<ScanReviewState | null>(null);
  const [fileScanStates, setFileScanStates] = useState<UploadFileScanState[]>([]);
  const [latestScannedPages, setLatestScannedPages] = useState(0);
  const [billingReviewOpen, setBillingReviewOpen] = useState(false);
  const [storageUploadError, setStorageUploadError] = useState('');
  const [scanRequired, setScanRequired] = useState(false);
  const uploadScanSequenceRef = useRef(0);
  const uploadScanPromiseRef = useRef<Promise<void> | null>(null);
  const scanCountdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanCountdownInitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [isCountdownInitializing, setIsCountdownInitializing] = useState(false);

  useEffect(() => {
    if (!settings.paperSizeCode && isCatalogReady) {
      setSettings(getDefaultPrintSettings(catalog));
    }
  }, [catalog, isCatalogReady, settings.paperSizeCode]);

  useEffect(() => {
    if (!paymentMethodCode && defaultPaymentMethod?.code) {
      setPaymentMethodCode(defaultPaymentMethod.code);
    }
  }, [defaultPaymentMethod, paymentMethodCode]);

  const estimateBreakdown = useMemo(
    () => calculateEstimate(submission.pageCount, settings, catalog),
    [catalog, settings, submission.pageCount],
  );
  const printRateUnitLabel = settings.printSideCode === 'double' ? 'sheet' : 'page';
  const sheetsPerCopyLabel = `${estimateBreakdown.sheetCount} sheet${estimateBreakdown.sheetCount === 1 ? '' : 's'}`;
  const totalSheetsLabel = `${estimateBreakdown.totalSheetCount} sheet${estimateBreakdown.totalSheetCount === 1 ? '' : 's'}`;

  const selectedPaymentMethod =
    catalog.paymentMethods.find((method) => method.code === paymentMethodCode) ??
    defaultPaymentMethod ??
    null;
  const requiresPaymentProof = Boolean(selectedPaymentMethod?.isOnline);
  const isCashPayment = Boolean(selectedPaymentMethod && !selectedPaymentMethod.isOnline);
  const missingPaymentProof = requiresPaymentProof && !paymentProof;
  const selectedFinishingOption =
    catalog.finishingOptions.find((option) => option.code === settings.finishingCode) ?? undefined;
  const finishingEstimateNote = getFinishingEstimateNote(
    selectedFinishingOption,
    settings.paperSizeCode,
    settings.paperSize || 'the selected paper size',
  );
  const isUploadSubmission =
    submission.type === SubmissionType.FILE || submission.type === SubmissionType.IMAGE;
  const hasWordUploads = isUploadSubmission && submission.fileNames.some((fileName) => isWordDocumentName(fileName));
  const hasManualUploadReview = isUploadSubmission && Boolean(scanError);
  const detectedColorModeCode = scanResult?.colorModeCode ?? 'unknown';
  const scanWarnings = scanResult?.warnings ?? [];
  const primaryScanWarning = scanWarnings[0] ?? '';
  const hasDetectedColorMode =
    scanResult?.colorStatus === 'ready' && detectedColorModeCode !== 'unknown';
  const detectedPageCount = scanResult?.pageCount;
  const hasDetectedPageCount =
    scanResult?.pageCountStatus === 'ready' && typeof detectedPageCount === 'number';
  const pageScanMessage = isUploadSubmission
    ? isScanningFiles
      ? 'Scanning the files you uploaded to storage now. Page count will update automatically when the scan finishes.'
      : isUploadingFiles
        ? 'Uploading your files to storage now. You can scan them after the upload finishes.'
      : scanError
        ? hasWordUploads
          ? 'This deployment could not complete the DOC or DOCX scan automatically. Enter the correct page count manually, or upload a PDF for exact automatic detection.'
          : 'The storage-based scan could not finish for this upload. Please review the page count before continuing.'
      : hasDetectedPageCount
          ? `Auto-detected ${detectedPageCount} page${detectedPageCount > 1 ? 's' : ''} from your upload. You can still adjust it if needed.`
          : scanRequired
            ? 'Your files are in storage. The document scan will start automatically in the background.'
            : hasWordUploads && scanResult?.manualPageFiles.length
              ? 'The Word-file conversion scan could not finish, so this page count is estimated. Review and adjust it before continuing, or upload a PDF for exact automatic detection.'
              : scanResult?.manualPageFiles.length
                ? `Manual page review is still needed for ${summarizeLimitedFiles(scanResult.manualPageFiles)}.`
              : `Upload a supported file and ${APP_NAME} will scan it after you move to the next step.`
    : 'Enter the actual number of pages to print.';
  const colorScanMessage = isUploadSubmission
    ? isScanningFiles
      ? 'Checking your stored files to suggest the best color mode.'
      : isUploadingFiles
        ? 'Uploading your files to storage first before color analysis starts.'
      : scanError
        ? hasWordUploads
          ? 'Choose the correct color mode manually for this Word upload, or upload a PDF if you want automatic detection.'
          : 'Choose the correct color mode manually because the storage-based scan did not finish.'
      : hasDetectedColorMode
          ? `Auto-detected ${getDetectedColorLabel(detectedColorModeCode)}. You can still switch this manually.`
          : scanRequired
            ? 'Color analysis will start automatically in the background.'
            : hasWordUploads && scanResult?.manualColorFiles.length
              ? 'The Word-file conversion scan could not finish, so review the color mode before continuing, or upload a PDF for exact automatic detection.'
              : scanResult?.manualColorFiles.length
                ? `Color review is still needed for ${summarizeLimitedFiles(scanResult.manualColorFiles)}.`
              : 'Choose the correct color mode for this order.'
    : 'Choose the correct color mode for this order.';
  const scanReviewColorOption = scanReview
    ? catalog.colorModes.find((mode) => mode.code === scanReview.colorModeCode) ?? null
    : null;
  const filesToScanIndexes = fileScanStates
    .map((fileState, index) =>
      fileState.status === 'pending' || fileState.status === 'scanning' ? index : -1,
    )
    .filter((index) => index >= 0);
  const filesToScan = filesToScanIndexes.map((index) => submission.fileNames[index]).filter(Boolean);
  const scanKnownPageCount =
    typeof detectedPageCount === 'number' && detectedPageCount > 0
      ? detectedPageCount
      : scanResult?.fileResults?.reduce(
          (total, result) => total + (typeof result.pageCount === 'number' ? result.pageCount : 0),
          0,
        ) || undefined;
  const scanCountdownText = isScanningFiles
    ? isCountdownInitializing || remainingSeconds === null
      ? 'Estimating scan time...'
      : remainingSeconds <= 0
        ? 'Finishing up...'
        : remainingSeconds <= 5
          ? `Almost done: ${formatCountdown(remainingSeconds)}`
          : `Time remaining: ${formatCountdown(remainingSeconds)}`
    : scanReview
      ? 'Ready for review'
      : '';
  const scanEtaText = isScanningFiles
    ? remainingSeconds === null
      ? 'ETA: --:--'
      : remainingSeconds <= 0
        ? 'ETA: Finishing up...'
        : `ETA: ${formatCountdown(remainingSeconds)}`
    : scanReview
      ? 'Ready for review'
      : '';

  useEffect(() => {
    if (scanCountdownInitTimeoutRef.current) {
      clearTimeout(scanCountdownInitTimeoutRef.current);
      scanCountdownInitTimeoutRef.current = null;
    }

    if (isScanningFiles && isCountdownInitializing) {
      scanCountdownInitTimeoutRef.current = setTimeout(() => {
        setIsCountdownInitializing(false);
      }, 1100);
    }

    return () => {
      if (scanCountdownInitTimeoutRef.current) {
        clearTimeout(scanCountdownInitTimeoutRef.current);
        scanCountdownInitTimeoutRef.current = null;
      }
    };
  }, [isCountdownInitializing, isScanningFiles]);

  useEffect(() => {
    if (!isScanningFiles) {
      if (scanCountdownIntervalRef.current) {
        clearInterval(scanCountdownIntervalRef.current);
        scanCountdownIntervalRef.current = null;
      }
      return;
    }

    if (remainingSeconds === null || remainingSeconds <= 0) {
      return;
    }

    if (scanCountdownIntervalRef.current) {
      clearInterval(scanCountdownIntervalRef.current);
    }

    scanCountdownIntervalRef.current = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (typeof prev !== 'number' || prev <= 0) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (scanCountdownIntervalRef.current) {
        clearInterval(scanCountdownIntervalRef.current);
        scanCountdownIntervalRef.current = null;
      }
    };
  }, [isScanningFiles, remainingSeconds]);

  useEffect(() => {
    return () => {
      if (scanCountdownIntervalRef.current) {
        clearInterval(scanCountdownIntervalRef.current);
        scanCountdownIntervalRef.current = null;
      }
      if (scanCountdownInitTimeoutRef.current) {
        clearTimeout(scanCountdownInitTimeoutRef.current);
        scanCountdownInitTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isUploadSubmission) {
      return;
    }

    const combinedResult = buildSubmissionScanResultFromFileStates(fileScanStates);
    setScanResult(combinedResult);

    const scannedTotalPages = fileScanStates.reduce((total, state) => {
      if (
        (state.status === 'scanned' || state.status === 'confirmed') &&
        state.pageCountStatus === 'ready' &&
        typeof state.pageCount === 'number'
      ) {
        return total + state.pageCount;
      }
      return total;
    }, 0);

    if (scannedTotalPages > 0) {
      setSubmission((prev) => ({
        ...prev,
        pageCount: scannedTotalPages,
      }));
    } else if (submission.fileNames.length === 0) {
      setSubmission((prev) => ({
        ...prev,
        pageCount: 1,
      }));
      setLatestScannedPages(0);
    }
  }, [fileScanStates, isUploadSubmission, submission.fileNames.length]);

  const resetUploadScanState = () => {
    uploadScanSequenceRef.current += 1;
    uploadScanPromiseRef.current = null;
    setIsScanningFiles(false);
    setScanError('');
    setScanResult(null);
    setScanReview(null);
    setIsCountdownInitializing(false);
    setRemainingSeconds(null);
  };

  const runUploadScan = useCallback(async () => {
    if (!isUploadSubmission || submission.files.length === 0) {
      setStep(2);
      return;
    }
    if (filesToScanIndexes.length === 0) {
      const mergedResult = buildSubmissionScanResultFromFileStates(fileScanStates);
      setScanResult(mergedResult);
      if (mergedResult) {
        setScanReview(
          buildScanReviewState({
            colorModes: catalog.colorModes,
            currentColorModeCode: settings.colorModeCode,
            fallbackPageCount: Math.max(1, submission.fileNames.length),
            fileNames: submission.fileNames,
            result: mergedResult,
          }),
        );
      }
      setStep(2);
      return;
    }

    if (uploadScanPromiseRef.current) {
      await uploadScanPromiseRef.current;
      return;
    }

    const scanSequence = uploadScanSequenceRef.current + 1;
    uploadScanSequenceRef.current = scanSequence;
    setIsCountdownInitializing(true);
    setRemainingSeconds(null);
    setIsScanningFiles(true);
    setScanError('');
    const knownPageCountFromSubmission =
      submission.pageCount > submission.fileNames.length ? submission.pageCount : undefined;

    const fallbackEstimate = getInitialEstimatedSeconds(Math.max(1, filesToScanIndexes.length));

    const storedFilesToScan = filesToScanIndexes
      .map((index) => submission.storedFiles[index])
      .filter(Boolean);
    void estimateStoredSubmissionScanSeconds(storedFilesToScan)
      .then((serverEstimate) => {
        if (uploadScanSequenceRef.current !== scanSequence) {
          return;
        }

        setRemainingSeconds(serverEstimate ?? fallbackEstimate);
      })
      .catch(() => {
        if (uploadScanSequenceRef.current !== scanSequence) {
          return;
        }
        setRemainingSeconds(fallbackEstimate);
      });

    const scanPromise = (async () => {
      try {
        const filesSubset = filesToScanIndexes.map((index) => submission.files[index]).filter(Boolean);
        const fileNamesSubset = filesToScanIndexes
          .map((index) => submission.fileNames[index])
          .filter(Boolean);
        const storedSubset = filesToScanIndexes
          .map((index) => submission.storedFiles[index])
          .filter(Boolean);

        setFileScanStates((prev) =>
          prev.map((state, index) =>
            filesToScanIndexes.includes(index) ? { ...state, status: 'scanning' } : state,
          ),
        );

        const storedResult = await scanStoredSubmissionFiles(storedSubset);
        const result =
          storedResult ?? (import.meta.env.DEV ? await scanSubmissionFiles(filesSubset) : null);

        if (uploadScanSequenceRef.current !== scanSequence) {
          return;
        }

        if (!result) {
          throw new Error(
            'The server-side document scan is not available right now. Please check the storage scan configuration and try again.',
          );
        }

        const hasWordScanWithoutPageEstimate =
          !import.meta.env.DEV &&
          fileNamesSubset.some((fileName, index) => {
            if (!isWordDocumentName(fileName)) {
              return false;
            }

            const fileResult = result.fileResults[index];
            return !fileResult || typeof fileResult.pageCount !== 'number' || fileResult.pageCount < 1;
          });

        if (hasWordScanWithoutPageEstimate) {
          throw new Error(
            primaryWarningFromResult(result) ||
              'This deployment could not estimate the DOC or DOCX page count. Enter it manually, or upload a PDF for exact automatic scanning.',
          );
        }
        const newScanPages = result.fileResults.reduce((total, fileResult) => {
          if (fileResult.pageCountStatus === 'ready' && typeof fileResult.pageCount === 'number') {
            return total + fileResult.pageCount;
          }
          return total;
        }, 0);
        setLatestScannedPages(newScanPages > 0 ? newScanPages : result.pageCount ?? 0);

        setScanRequired(false);
        setFileScanStates((prev) => {
          const next = [...prev];
          filesToScanIndexes.forEach((sourceIndex, scanIndex) => {
            const scannedResult = result.fileResults[scanIndex];
            if (!scannedResult) {
              next[sourceIndex] = {
                ...next[sourceIndex],
                status: 'error',
              };
              return;
            }
            next[sourceIndex] = {
              colorModeCode: scannedResult.colorModeCode,
              colorStatus: scannedResult.colorStatus,
              fileName: scannedResult.fileName,
              pageCount: scannedResult.pageCount,
              pageCountStatus: scannedResult.pageCountStatus,
              status: 'scanned',
              warnings: scannedResult.warnings ?? [],
            };
          });
          const combinedResult = buildSubmissionScanResultFromFileStates(next);
          setScanResult(combinedResult);
          if (combinedResult && typeof combinedResult.pageCount === 'number' && combinedResult.pageCount > 0) {
            setSubmission((prevSubmission) => ({
              ...prevSubmission,
              pageCount: combinedResult.pageCount ?? prevSubmission.pageCount,
            }));
          }
          if (combinedResult) {
            setScanReview(
              buildScanReviewState({
                colorModes: catalog.colorModes,
                currentColorModeCode: settings.colorModeCode,
                fallbackPageCount: Math.max(1, submission.fileNames.length),
                fileNames: submission.fileNames,
                result: combinedResult,
              }),
            );
          }
          return next;
        });
      } catch (error) {
        if (uploadScanSequenceRef.current !== scanSequence) {
          return;
        }

        setScanRequired(true);
        setScanError(
          error instanceof Error
            ? error.message
            : 'We could not scan this file automatically. Please review it manually.',
        );
        setFileScanStates((prev) =>
          prev.map((state, index) =>
            filesToScanIndexes.includes(index) ? { ...state, status: 'error' } : state,
          ),
        );
      } finally {
        if (uploadScanSequenceRef.current === scanSequence) {
          setIsScanningFiles(false);
          uploadScanPromiseRef.current = null;
        }
      }
    })();

    uploadScanPromiseRef.current = scanPromise;
    await scanPromise;
  }, [
    catalog.colorModes,
    fileScanStates,
    filesToScanIndexes,
    isUploadSubmission,
    settings.colorModeCode,
    submission,
  ]);

  const canProceedFromStepOne =
    customerInfo.name.trim() &&
    customerInfo.contact.trim() &&
    submission.pageCount > 0 &&
    ((submission.type === SubmissionType.FILE || submission.type === SubmissionType.IMAGE)
      ? submission.fileNames.length > 0
      : submission.type === SubmissionType.LINK
        ? submission.link?.trim()
        : submission.note?.trim());

  const submissionOptions = [
    { icon: FileText, label: 'File', type: SubmissionType.FILE },
    { icon: ImageIcon, label: 'Image', type: SubmissionType.IMAGE },
    { icon: LinkIcon, label: 'Link', type: SubmissionType.LINK },
    { icon: Info, label: 'Note', type: SubmissionType.NOTE },
  ];

  const handleSubmissionTypeChange = (type: SubmissionType) => {
    resetUploadScanState();
    setStorageUploadError('');
    setScanRequired(false);
    setSubmission((prev) => ({
      ...prev,
      fileNames:
        type === prev.type && (type === SubmissionType.FILE || type === SubmissionType.IMAGE)
          ? prev.fileNames
          : [],
      files:
        type === prev.type && (type === SubmissionType.FILE || type === SubmissionType.IMAGE)
          ? prev.files
          : [],
      storedFiles:
        type === prev.type && (type === SubmissionType.FILE || type === SubmissionType.IMAGE)
          ? prev.storedFiles
          : [],
      link: type === SubmissionType.LINK ? prev.link : '',
      note: type === SubmissionType.NOTE ? prev.note : '',
      type,
    }));
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from<File>(event.target.files ?? []);
    if (selectedFiles.length === 0) {
      return;
    }

    const seen = new Set(submission.files.map(buildFileKey));
    const uniqueSelectedFiles: File[] = [];

    for (const file of selectedFiles) {
      const key = buildFileKey(file);
      if (seen.has(key)) {
        continue;
      }

      seen.add(key);
      uniqueSelectedFiles.push(file);
    }

    if (uniqueSelectedFiles.length === 0) {
      event.target.value = '';
      return;
    }

    setIsUploadingFiles(true);
    setStorageUploadError('');

    try {
      const uploadedFiles =
        supabase && isSupabaseConfigured
          ? await uploadOrderAssets(supabase, uniqueSelectedFiles, {
              kind: 'submission',
              scope: user?.authUserId ?? getGuestDeviceId(),
            })
          : uniqueSelectedFiles.map((file) => ({
              lastModified: file.lastModified,
              name: file.name,
              size: file.size,
              type: file.type || undefined,
            }));

      resetUploadScanState();
      setScanRequired(true);
      setSubmission((prev) => ({
        ...prev,
        fileNames: [...prev.fileNames, ...uniqueSelectedFiles.map((file) => file.name)],
        files: [...prev.files, ...uniqueSelectedFiles],
        storedFiles: [...prev.storedFiles, ...uploadedFiles],
      }));
      setFileScanStates((prev) => [
        ...prev,
        ...uniqueSelectedFiles.map<UploadFileScanState>((file) => ({
          colorModeCode: 'unknown',
          colorStatus: 'unavailable',
          fileName: file.name,
          pageCount: undefined,
          pageCountStatus: 'needs_review',
          status: 'pending',
          warnings: [],
        })),
      ]);
    } catch (error) {
      setStorageUploadError(
        error instanceof Error
          ? error.message
          : 'We could not upload your file to storage yet. Please try again.',
      );
    } finally {
      setIsUploadingFiles(false);
      event.target.value = '';
    }
  };

  const handleRemoveSelectedFile = (indexToRemove: number, keepReviewOpen = false) => {
    const remainingFiles = submission.files.filter((_, index) => index !== indexToRemove);
    if (keepReviewOpen) {
      uploadScanSequenceRef.current += 1;
      uploadScanPromiseRef.current = null;
      setIsScanningFiles(false);
      setScanError('');
      setIsCountdownInitializing(false);
      setRemainingSeconds(null);
    } else {
      resetUploadScanState();
    }
    setStorageUploadError('');
    setScanRequired(remainingFiles.length > 0 && isUploadSubmission);
    const nextFileNames = submission.fileNames.filter((_, index) => index !== indexToRemove);
    const nextFileScanStates = fileScanStates.filter((_, index) => index !== indexToRemove);
    setSubmission((prev) => ({
      ...prev,
      fileNames: nextFileNames,
      files: prev.files.filter((_, index) => index !== indexToRemove),
      pageCount: remainingFiles.length > 0 ? Math.max(1, remainingFiles.length) : 1,
      storedFiles: prev.storedFiles.filter((_, index) => index !== indexToRemove),
    }));
    setFileScanStates(nextFileScanStates);
    if (keepReviewOpen) {
      const nextCombinedResult = buildSubmissionScanResultFromFileStates(nextFileScanStates);
      if (nextCombinedResult && nextFileNames.length > 0) {
        setScanReview(
          buildScanReviewState({
            colorModes: catalog.colorModes,
            currentColorModeCode: settings.colorModeCode,
            fallbackPageCount: Math.max(1, nextFileNames.length),
            fileNames: nextFileNames,
            result: nextCombinedResult,
          }),
        );
      } else {
        setScanReview(null);
      }
    }
  };

  const handleClearSelectedFiles = () => {
    resetUploadScanState();
    setStorageUploadError('');
    setScanRequired(false);
    setSubmission((prev) => ({
      ...prev,
      fileNames: [],
      files: [],
      pageCount: 1,
      storedFiles: [],
    }));
    setFileScanStates([]);
    setLatestScannedPages(0);
  };

  const handleApplyScanReview = () => {
    if (!scanReview) {
      return;
    }

    const resolvedColorMode =
      catalog.colorModes.find((mode) => mode.code === scanReview.colorModeCode) ?? null;

    if (resolvedColorMode) {
      setSettings((prev) => ({
        ...prev,
        colorMode: resolvedColorMode.label,
        colorModeCode: resolvedColorMode.code,
      }));
    }

    setSubmission((prev) => ({
      ...prev,
      pageCount: Math.max(1, scanReview.pageCount),
    }));
    setFileScanStates((prev) =>
      prev.map((fileState) =>
        fileState.status === 'scanned' ? { ...fileState, status: 'confirmed' } : fileState,
      ),
    );
    setScanReview(null);
    setStep(2);
  };

  const handleDismissScanReview = () => {
    setScanReview(null);
  };

  const handleOpenBillingReview = () => {
    setBillingReviewOpen(true);
  };

  const handleDismissBillingReview = () => {
    setBillingReviewOpen(false);
  };

  const handleConfirmBillingReview = () => {
    setBillingReviewOpen(false);
    setStep(3);
  };

  const handleNextStep = async () => {
    if (step === 1) {
      if (isUploadSubmission) {
        if (isUploadingFiles) {
          return;
        }

        if (scanError) {
          setStep(2);
          return;
        }

        if (scanRequired || !scanResult) {
          await runUploadScan();
          return;
        }
      }

      setStep(2);
      return;
    }

    if (step === 2) {
      handleOpenBillingReview();
      return;
    }

    await handleSubmit();
  };

  useEffect(() => {
    if (
      !isUploadSubmission ||
      !scanRequired ||
      isUploadingFiles ||
      isScanningFiles ||
      Boolean(scanError) ||
      submission.storedFiles.length === 0 ||
      filesToScanIndexes.length === 0
    ) {
      return;
    }

    void runUploadScan();
  }, [
    isScanningFiles,
    isUploadSubmission,
    isUploadingFiles,
    runUploadScan,
    scanError,
    scanRequired,
    submission.storedFiles.length,
    filesToScanIndexes.length,
  ]);

  const handleSubmit = async () => {
    setSubmitError('');

    if (!isCatalogReady || !selectedPaymentMethod) {
      setSubmitError('Print configuration is not available yet. Please ask the admin to finish setup.');
      return;
    }

    if (requiresPaymentProof && !paymentProof) {
      setSubmitError('Upload your payment receipt first before submitting this GCash order.');
      return;
    }

    setIsSubmitting(true);

    try {
      const newOrder = await addOrder({
        customerContact: customerInfo.contact,
        customerEmail: customerInfo.email || undefined,
        customerName: customerInfo.name,
        estimatedTotal: estimateBreakdown.total,
        fileName: summarizeSubmissionFiles(submission.fileNames),
        fileNames: submission.fileNames,
        fileLink: submission.link,
        pageCount: submission.pageCount,
        paymentMethod: selectedPaymentMethod.label,
        paymentMethodCode: selectedPaymentMethod.code,
        paymentProofFile: paymentProof || undefined,
        paymentStatus:
          selectedPaymentMethod.isOnline
            ? PaymentStatus.PENDING_VERIFICATION
            : PaymentStatus.UNPAID,
        pricingBreakdown: estimateBreakdown,
        settings,
        submissionFiles: submission.storedFiles,
        submissionUploadFiles: submission.files,
        submissionNote: submission.note,
        submissionType: submission.type,
        userType: user ? UserType.REGISTERED : UserType.GUEST,
      });

      navigate('/confirmation', { state: { order: newOrder } });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : 'Unable to submit your order right now.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const sectionCardClass =
    'ui-mobile-surface space-y-5 rounded-[1.5rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_18px_45px_-36px_rgba(53,106,246,0.4)] sm:space-y-6 sm:rounded-3xl sm:p-6';
  const inputClass =
    'ui-site-field w-full rounded-xl border border-[var(--site-border)] bg-white px-4 py-3';
  const selectedOptionClass =
    'ui-accent-copy ui-brand-shadow border-[var(--site-primary)] bg-[var(--site-primary)] text-white';
  const subtleOptionClass =
    'ui-accent-copy border-[var(--site-border)] bg-white text-slate-600 hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]';
  const softNoteClass =
    'ui-mobile-card rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)] px-4 py-3 text-sm font-medium text-[var(--site-primary-strong)]';
  const primaryButtonClass =
    'ui-accent-copy ui-brand-shadow bg-[var(--site-primary)] text-white hover:bg-[var(--site-primary-strong)]';
  const secondaryButtonClass =
    'ui-accent-copy border border-[var(--site-border)] bg-white text-slate-600 hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]';

  const renderStepIndicator = () => (
    <div className="mb-8 flex items-center justify-center gap-2 sm:mb-12 sm:gap-4">
      {[1, 2, 3].map((currentStep) => (
        <React.Fragment key={currentStep}>
          <div
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-all sm:h-10 sm:w-10 sm:text-base',
              step === currentStep
                ? 'ui-brand-shadow scale-110 bg-[var(--site-primary)] text-white'
                : step > currentStep
                  ? 'bg-[var(--site-primary)] text-white'
                  : 'bg-slate-200 text-slate-500',
            )}
          >
            {step > currentStep ? <CheckCircle className="w-6 h-6" /> : currentStep}
          </div>
          {currentStep < 3 && (
            <div
              className={cn(
                'h-1 w-6 rounded-full sm:w-12',
                step > currentStep ? 'bg-[var(--site-primary)]' : 'bg-slate-200',
              )}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );

  const renderStepOne = () => (
    <motion.div
      key="step1"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="space-y-6 sm:space-y-8"
    >
      <section className={sectionCardClass}>
        <h3 className="ui-card-title ui-accent-copy flex items-center gap-2 text-slate-900">
          <User className="w-5 h-5 text-[var(--site-primary)]" />
          Customer Information
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600">Full Name</label>
            <input
              type="text"
              value={customerInfo.name}
              onChange={(event) =>
                setCustomerInfo((prev) => ({ ...prev, name: event.target.value }))
              }
              className={inputClass}
              placeholder="Enter your name"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600">Contact Number</label>
            <input
              type="text"
              value={customerInfo.contact}
              onChange={(event) =>
                setCustomerInfo((prev) => ({ ...prev, contact: event.target.value }))
              }
              className={inputClass}
              placeholder="09XXXXXXXXX"
            />
          </div>
          <div className="md:col-span-2 space-y-2">
            <label className="text-sm font-semibold text-slate-600">
              Email Address (Optional)
            </label>
            <input
              type="email"
              value={customerInfo.email}
              onChange={(event) =>
                setCustomerInfo((prev) => ({ ...prev, email: event.target.value }))
              }
              className={inputClass}
              placeholder="your@email.com"
            />
          </div>
        </div>
      </section>

      <section className={sectionCardClass}>
        <h3 className="ui-card-title ui-accent-copy flex items-center gap-2 text-slate-900">
          <Upload className="w-5 h-5 text-[var(--site-primary)]" />
          Submission Method
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {submissionOptions.map((item) => (
            <button
              key={item.type}
              onClick={() => handleSubmissionTypeChange(item.type)}
              className={cn(
                'ui-mobile-tile flex min-h-[4.75rem] flex-col items-center justify-center gap-2 rounded-2xl border-2 p-3 text-center transition-all sm:min-h-0 sm:p-4',
                submission.type === item.type
                  ? 'ui-brand-soft-shadow border-[var(--site-primary)] bg-[var(--site-primary-soft)] text-[var(--site-primary-strong)]'
                  : 'border-[var(--site-border)] text-slate-500 hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]',
              )}
            >
              <item.icon className="w-6 h-6" />
              <span className="text-xs font-bold">{item.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-6">
          {submission.type === SubmissionType.FILE || submission.type === SubmissionType.IMAGE ? (
            <div className="space-y-4">
              <input
                id="submission-files-input"
                type="file"
                disabled={isUploadingFiles}
                onChange={handleFileChange}
                className="sr-only"
                multiple
                accept={submission.type === SubmissionType.FILE ? FILE_ACCEPT : 'image/*'}
              />
              <label
                htmlFor="submission-files-input"
                className={cn(
                  'ui-mobile-card-lg block rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center transition-colors sm:p-8',
                  isUploadingFiles
                    ? 'cursor-wait opacity-70'
                    : 'cursor-pointer border-[var(--site-border)] hover:border-[var(--site-primary)] hover:bg-[var(--site-primary-soft)]/45',
                )}
              >
                <div className="space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--site-primary-soft)] text-[var(--site-primary)]">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">
                    {isUploadingFiles
                      ? 'Uploading to storage...'
                      : submission.fileNames.length > 0
                        ? 'Add another file'
                        : 'Choose one or more files'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {submission.type === SubmissionType.FILE
                      ? 'PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, and TXT supported'
                      : 'JPG, PNG, WEBP, and other images supported'}
                  </p>
                </div>
              </label>

              {storageUploadError && submission.fileNames.length === 0 ? (
                <div className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {storageUploadError}
                </div>
              ) : null}

              {submission.fileNames.length > 0 && (
                <div className="ui-mobile-card-lg space-y-4 rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/35 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {submission.fileNames.length} file{submission.fileNames.length > 1 ? 's' : ''}{' '}
                        selected
                      </p>
                      <p className="text-xs text-slate-500">
                        Add more files if this order includes multiple documents.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <label
                        htmlFor="submission-files-input"
                        className={cn(
                          'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold',
                          primaryButtonClass,
                          isUploadingFiles ? 'cursor-wait opacity-60' : 'cursor-pointer',
                        )}
                      >
                        <Plus className="h-4 w-4" />
                        Add more files
                      </label>
                      <button
                        type="button"
                        onClick={handleClearSelectedFiles}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--site-border)] bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                        Clear all
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {submission.fileNames.map((fileName, index) => {
                      const fileState = fileScanStates[index];

                      return (
                        <div
                          key={`${fileName}-${index}`}
                          className="ui-mobile-card ui-brand-soft-shadow flex flex-col gap-3 rounded-xl border border-white bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="pt-0.5">
                              {submission.type === SubmissionType.FILE ? (
                                <FileText className="h-5 w-5 shrink-0 text-[var(--site-primary)]" />
                              ) : (
                                <ImageIcon className="h-5 w-5 shrink-0 text-[var(--site-primary)]" />
                              )}
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="break-words text-sm font-semibold text-slate-700 sm:truncate">{fileName}</p>
                              <p className="text-xs text-slate-500">
                                {isUploadingFiles && fileState?.status === 'pending'
                                  ? 'Uploading to storage...'
                                  : fileState?.status === 'pending'
                                    ? 'Waiting to scan...'
                                    : fileState?.status === 'scanning'
                                      ? 'Scanning...'
                                      : fileState?.pageCountStatus === 'ready' &&
                                          typeof fileState.pageCount === 'number'
                                        ? `${fileState.pageCount} page${fileState.pageCount > 1 ? 's' : ''}`
                                        : 'Manual page count needed'}
                                {' | '}
                                {fileState?.status === 'pending'
                                  ? 'Waiting to scan...'
                                  : fileState?.status === 'scanning'
                                    ? 'Scanning...'
                                    : fileState?.colorStatus === 'ready' &&
                                        fileState?.colorModeCode === 'colored'
                                      ? 'Colored'
                                      : fileState?.colorStatus === 'ready' &&
                                          fileState?.colorModeCode === 'bw'
                                        ? 'Black and White'
                                        : 'Choose color manually'}
                                {' | '}
                                {fileState?.status === 'scanned' || fileState?.status === 'confirmed'
                                  ? 'Scanned'
                                  : fileState?.status === 'scanning'
                                    ? 'Scanning...'
                                    : fileState?.status === 'error'
                                      ? 'Error'
                                      : 'Waiting to scan...'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveSelectedFile(index)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Remove file"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {(isUploadingFiles || isScanningFiles || storageUploadError || scanError || scanResult || scanRequired) && (
                    <div
                      className={cn(
                        'rounded-xl border px-4 py-3 text-sm',
                        storageUploadError || scanError
                          ? 'border-rose-100 bg-rose-50 text-rose-700'
                          : scanWarnings.length > 0
                            ? 'border-amber-100 bg-amber-50 text-amber-700'
                          : isUploadingFiles || isScanningFiles
                            ? 'border-[var(--site-border)] bg-[var(--site-primary-soft)] text-[var(--site-primary-strong)]'
                            : hasDetectedPageCount && hasDetectedColorMode
                              ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                              : 'border-amber-100 bg-amber-50 text-amber-700',
                      )}
                    >
                      <p className="font-semibold">
                        {isUploadingFiles
                          ? 'Uploading files to storage...'
                          : isScanningFiles
                            ? 'Scanning stored documents...'
                            : storageUploadError
                              ? 'Storage upload needs attention.'
                              : scanError
                                ? 'Automatic scan needs manual follow-up.'
                                : scanWarnings.length > 0
                                  ? 'Scan returned a review note.'
                                : scanRequired
                                  ? 'Files are ready for scan'
                                  : 'Upload scan summary'}
                      </p>
                      <p className="mt-1">
                        {storageUploadError || scanError || primaryScanWarning || pageScanMessage}
                        {!isUploadingFiles &&
                        !isScanningFiles &&
                        !storageUploadError &&
                        !scanError &&
                        hasDetectedColorMode
                          ? ` Auto-detected color: ${getDetectedColorLabel(detectedColorModeCode)}.`
                          : ''}
                      </p>
                      {!isUploadingFiles &&
                      !isScanningFiles &&
                      !storageUploadError &&
                      !scanError &&
                      !primaryScanWarning &&
                      scanResult?.manualColorFiles.length ? (
                        <p className="mt-1">
                          Color review needed for {summarizeLimitedFiles(scanResult.manualColorFiles)}.
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : submission.type === SubmissionType.LINK ? (
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-600">Paste Document Link</label>
              <input
                type="url"
                value={submission.link}
                onChange={(event) =>
                  setSubmission((prev) => ({ ...prev, link: event.target.value }))
                }
                className={inputClass}
                placeholder="Shared document or cloud storage URL"
              />
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-600">Special Note</label>
              <textarea
                value={submission.note}
                onChange={(event) =>
                  setSubmission((prev) => ({ ...prev, note: event.target.value }))
                }
                className={`${inputClass} h-24 resize-none`}
                placeholder="Describe your request..."
              />
            </div>
          )}
        </div>

        {isUploadSubmission ? (
          <div className={cn('grid grid-cols-1 gap-4', hasManualUploadReview && 'md:grid-cols-[minmax(0,1fr)_220px]')}>
            <div className="ui-mobile-card-lg rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/35 px-4 py-4">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Scan Stage
              </p>
              <p className="mt-1 text-sm text-slate-600">{pageScanMessage}</p>
              <p className="mt-2 text-xs text-slate-500">
                {hasManualUploadReview
                  ? 'You can continue with a manual page count in this deployment, or upload a PDF if you want the automatic scan to stay exact.'
                  : 'Your files are uploaded first. The document scan starts only when you click Next.'}
              </p>
            </div>
            {hasManualUploadReview ? (
              <div className="space-y-2">
                <label className="text-sm font-semibold text-slate-600">Manual Page Count</label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={submission.pageCount}
                  onChange={(event) =>
                    setSubmission((prev) => ({
                      ...prev,
                      pageCount: Math.max(1, Number(event.target.value) || 1),
                    }))
                  }
                  className={inputClass}
                />
              </div>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_220px]">
            <div className="ui-mobile-card-lg rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Page Count
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {pageScanMessage}
              </p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-semibold text-slate-600">Number of Pages</label>
              <input
                type="number"
                min={1}
                step={1}
                value={submission.pageCount}
                readOnly={isUploadSubmission}
                onChange={(event) =>
                  !isUploadSubmission
                    ? setSubmission((prev) => ({
                        ...prev,
                        pageCount: Math.max(1, Number(event.target.value) || 1),
                      }))
                    : undefined
                }
                className={cn(
                  'w-full rounded-xl border px-4 py-3 outline-none',
                  isUploadSubmission
                    ? 'cursor-not-allowed border-[var(--site-border)] bg-[var(--site-primary-soft)]/35 text-slate-700'
                    : 'ui-site-field border-[var(--site-border)]',
                )}
              />
            </div>
          </div>
        )}
      </section>
    </motion.div>
  );

  const renderStepTwo = () => (
    <motion.div
      key="step2"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="space-y-6 sm:space-y-8"
    >
      <section className="ui-mobile-surface space-y-6 rounded-[1.5rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_18px_45px_-36px_rgba(53,106,246,0.4)] sm:space-y-8 sm:rounded-3xl sm:p-6">
        <h3 className="ui-card-title ui-accent-copy flex items-center gap-2 text-slate-900">
          <Settings className="w-5 h-5 text-[var(--site-primary)]" />
          Print Configuration
        </h3>

        {!isCatalogReady && (
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
            Print settings are not available yet. Configure the catalog in Supabase first.
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 sm:gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Paper Size</label>
            <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3">
              {catalog.paperSizes.map((size) => (
                <button
                  key={size.code}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      paperSize: size.label,
                      paperSizeCode: size.code,
                    }))
                  }
                  className={cn(
                    'py-2 rounded-xl text-xs font-bold border transition-all',
                    settings.paperSizeCode === size.code
                      ? selectedOptionClass
                      : subtleOptionClass,
                  )}
                >
                  {size.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Color Mode</label>
            <div className="grid grid-cols-2 gap-2">
              {catalog.colorModes.map((mode) => (
                <button
                  key={mode.code}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      colorMode: mode.label,
                      colorModeCode: mode.code,
                    }))
                  }
                  className={cn(
                    'flex-1 py-2 rounded-xl text-xs font-bold border transition-all',
                    settings.colorModeCode === mode.code
                      ? selectedOptionClass
                      : subtleOptionClass,
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500">{colorScanMessage}</p>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Print Side</label>
            <div className="grid grid-cols-2 gap-2">
              {catalog.printSides.map((side) => (
                <button
                  key={side.code}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      printSide: side.label,
                      printSideCode: side.code,
                    }))
                  }
                  className={cn(
                    'flex-1 py-2 rounded-xl text-xs font-bold border transition-all',
                    settings.printSideCode === side.code
                      ? selectedOptionClass
                      : subtleOptionClass,
                  )}
                >
                  {side.code === 'single' ? 'Single' : side.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Number of Copies</label>
            <div className="flex w-full items-center justify-between gap-4 rounded-xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/35 p-2 sm:w-fit sm:justify-start">
              <button
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    copies: Math.max(1, prev.copies - 1),
                  }))
                }
                className="ui-brand-soft-shadow flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-600 hover:text-[var(--site-primary)]"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-lg font-bold w-8 text-center">{settings.copies}</span>
              <button
                onClick={() => setSettings((prev) => ({ ...prev, copies: prev.copies + 1 }))}
                className="ui-brand-soft-shadow flex h-8 w-8 items-center justify-center rounded-lg bg-white text-slate-600 hover:text-[var(--site-primary)]"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Orientation</label>
            <div className="grid grid-cols-2 gap-2">
              {catalog.orientations.map((orientation) => (
                <button
                  key={orientation.code}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      orientation: orientation.label,
                      orientationCode: orientation.code,
                    }))
                  }
                  className={cn(
                    'flex-1 py-2 rounded-xl text-xs font-bold border transition-all',
                    settings.orientationCode === orientation.code
                      ? selectedOptionClass
                      : subtleOptionClass,
                  )}
                >
                  {orientation.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <label className="text-sm font-bold text-slate-700">Finishing Options</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {catalog.finishingOptions.map((option) => (
                <button
                  key={option.code}
                  onClick={() =>
                    setSettings((prev) => ({
                      ...prev,
                      finishing: option.label,
                      finishingCode: option.code,
                    }))
                  }
                  className={cn(
                    'py-2 rounded-xl text-xs font-bold border transition-all',
                    settings.finishingCode === option.code
                      ? selectedOptionClass
                      : subtleOptionClass,
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {finishingEstimateNote && (
              <p className={softNoteClass}>
                {finishingEstimateNote}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <label className="text-sm font-bold text-slate-700">Additional Notes</label>
          <textarea
            value={settings.notes}
            onChange={(event) => setSettings((prev) => ({ ...prev, notes: event.target.value }))}
            className={`${inputClass} h-24 resize-none`}
            placeholder="Any special instructions?"
          />
        </div>
      </section>
    </motion.div>
  );

  const renderStepThree = () => (
    <motion.div
      key="step3"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="space-y-6 sm:space-y-8"
    >
      <section className="ui-mobile-surface space-y-6 rounded-[1.5rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_18px_45px_-36px_rgba(53,106,246,0.4)] sm:space-y-8 sm:rounded-3xl sm:p-6">
        <h3 className="ui-card-title ui-accent-copy flex items-center gap-2 text-slate-900">
          <CreditCard className="w-5 h-5 text-[var(--site-primary)]" />
          Payment Method
        </h3>

        {!selectedPaymentMethod && (
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
            No payment method is active yet. Ask the admin to enable at least one payment option.
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          {catalog.paymentMethods.map((method) => (
            <button
              key={method.code}
              onClick={() => setPaymentMethodCode(method.code)}
              className={cn(
                'flex flex-col items-center gap-4 rounded-2xl border-2 p-4 transition-all sm:p-6',
                paymentMethodCode === method.code
                  ? 'border-[var(--site-primary)] bg-[var(--site-primary-soft)]'
                  : 'border-[var(--site-border)] hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]/35',
              )}
            >
              <div
                className={cn(
                  'w-12 h-12 rounded-xl flex items-center justify-center',
                  paymentMethodCode === method.code
                    ? method.isOnline
                      ? 'bg-[var(--site-primary)] text-white'
                      : 'bg-[var(--site-primary-strong)] text-white'
                    : 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]',
                )}
              >
                {method.isOnline ? (
                  <CreditCard className="w-6 h-6" />
                ) : (
                  <Wallet className="w-6 h-6" />
                )}
              </div>
              <div className="text-center">
                <p className="font-bold text-slate-900">{method.label}</p>
                <p className="text-xs text-slate-500 mt-1">
                  {method.instructions ||
                    (method.isOnline
                      ? 'Pay now for faster processing'
                      : 'Pay upon approval or pickup')}
                </p>
              </div>
            </button>
          ))}
        </div>

        {selectedPaymentMethod?.isOnline && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="ui-mobile-card-lg space-y-5 rounded-2xl border border-[var(--site-border)] bg-[linear-gradient(135deg,#f8fbff_0%,#eef5ff_100%)] p-4 sm:space-y-6 sm:p-6"
          >
            <div className="flex flex-col items-center gap-5 md:flex-row md:items-center md:gap-6">
              <div className="h-28 w-28 rounded-xl bg-white p-2 shadow-sm sm:h-32 sm:w-32">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
                    selectedPaymentMethod.qrPayload || selectedPaymentMethod.code,
                  )}`}
                  alt={`${selectedPaymentMethod.label} QR`}
                  className="w-full h-full"
                />
              </div>
              <div className="space-y-2 text-center md:text-left">
                <p className="text-sm font-bold text-[var(--site-primary-strong)]">Scan to Pay</p>
                <p className="text-xl font-black text-[var(--site-primary)] sm:text-2xl">
                  {formatCurrency(estimateBreakdown.total)}
                </p>
                <p className="text-xs font-medium text-[var(--site-primary-strong)]">
                  Account: {selectedPaymentMethod.accountName || `${APP_NAME} Shop`} (
                  {selectedPaymentMethod.accountNumber || '0912 345 6789'})
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-bold text-[var(--site-primary-strong)]">
                Upload Proof of Payment
              </label>
              <div className="relative group">
                <input
                  type="file"
                  onChange={(event) => setPaymentProof(event.target.files?.[0] || null)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  accept="image/*"
                />
                <div className="rounded-xl border-2 border-dashed border-[var(--site-border-strong)] bg-white p-4 text-center transition-colors group-hover:border-[var(--site-primary)]">
                  {paymentProof ? (
                    <p className="break-words text-sm font-bold text-[var(--site-primary)] sm:truncate">
                      {paymentProof.name}
                    </p>
                  ) : (
                    <p className="text-sm font-medium text-slate-500">
                      Click to upload screenshot
                    </p>
                  )}
                </div>
              </div>
              <div
                className={cn(
                  'rounded-xl border px-4 py-3 text-sm',
                  paymentProof
                    ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                    : 'border-rose-100 bg-rose-50 text-rose-700',
                )}
              >
                {paymentProof
                  ? 'Receipt attached. Your GCash payment will be verified before the order proceeds.'
                  : 'Upload a clear GCash receipt or screenshot first. The order cannot be submitted without proof of payment.'}
              </div>
            </div>
          </motion.div>
        )}

        {isCashPayment && (
          <div className="ui-mobile-card rounded-2xl border border-amber-100 bg-amber-50 px-4 py-4 text-sm leading-relaxed text-amber-800">
            Cash orders stay on <span className="font-bold">Pending Payment</span> until payment is
            settled. Please pay first before expecting the order to be reviewed or processed, so the
            shop does not reserve ink and paper for unpaid jobs.
          </div>
        )}
      </section>
    </motion.div>
  );

  const renderSummary = () => (
    <div className="space-y-4 sm:space-y-6">
      <div className="ui-mobile-surface rounded-[1.5rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_18px_45px_-36px_rgba(53,106,246,0.4)] lg:sticky lg:top-24 sm:rounded-3xl sm:p-6">
        <h4 className="font-bold text-slate-900 mb-6 pb-4 border-b border-slate-100">
          Billing Summary
        </h4>

        <div className="space-y-4 mb-8">
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-500">Print Rate</span>
            <span className="text-right font-semibold text-slate-900">
              {formatCurrency(estimateBreakdown.printRate)} / {printRateUnitLabel}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-500">Pages</span>
            <span className="text-right font-semibold text-slate-900">{estimateBreakdown.pageCount}</span>
          </div>
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-500">Printed Sheets</span>
            <span className="text-right font-semibold text-slate-900">{sheetsPerCopyLabel}</span>
          </div>
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-500">Copies</span>
            <span className="text-right font-semibold text-slate-900">x{estimateBreakdown.copies}</span>
          </div>
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-500">Total Sheets</span>
            <span className="text-right font-semibold text-slate-900">{totalSheetsLabel}</span>
          </div>
          <div className="flex items-start justify-between gap-3 text-sm">
            <span className="text-slate-500">Base Print Cost</span>
            <span className="text-right font-semibold text-slate-900">
              {formatCurrency(estimateBreakdown.printCost)}
            </span>
          </div>
          {settings.printSideCode === 'double' && (
            <p className="ui-mobile-card rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)] px-4 py-3 text-xs font-medium leading-relaxed text-[var(--site-primary-strong)]">
              Back-to-back printing uses the physical sheet count. {estimateBreakdown.pageCount}{' '}
              page{estimateBreakdown.pageCount === 1 ? '' : 's'} will print on {sheetsPerCopyLabel}{' '}
              per copy.
            </p>
          )}
          {estimateBreakdown.finishingFee > 0 && (
            <div className="flex items-start justify-between gap-3 text-sm">
              <span className="text-slate-500">{settings.finishing} Fee</span>
              <span className="text-right font-semibold text-slate-900">
                {formatCurrency(estimateBreakdown.finishingFee)}
              </span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 font-medium">Estimated Total</span>
              <span className="ui-metric text-right text-xl text-[var(--site-primary)] sm:text-2xl">
                {formatCurrency(estimateBreakdown.total)}
              </span>
          </div>
          <p className="text-[10px] text-slate-400 text-center uppercase tracking-wider font-bold">
            Final price may still be reviewed by staff
          </p>
        </div>
      </div>

      <div className="ui-mobile-card flex items-start gap-3 rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/70 p-4">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-[var(--site-primary)]" />
        <p className="text-xs leading-relaxed text-[var(--site-primary-strong)]">
          Guest reference numbers are saved automatically on the current device for easier order
          tracking later.
        </p>
      </div>
    </div>
  );

  const scanLoadingStages = ['Files', 'Pages', 'Color', 'Review'];

  const renderScanOverlay = () => (
    <AnimatePresence>
      {isScanningFiles && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-slate-950/20 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 10 }}
            className="relative my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-[1.75rem] border border-[var(--site-border)] bg-white/98 p-4 shadow-2xl shadow-slate-900/10 max-sm:mt-3 sm:max-h-[min(46rem,calc(100dvh-2rem))] sm:rounded-[2.25rem] sm:p-7"
          >
            <div className="pointer-events-none absolute -left-10 top-8 hidden h-28 w-28 rounded-full bg-[rgba(53,106,246,0.14)] blur-3xl sm:block" />
            <div className="pointer-events-none absolute -right-8 top-2 hidden h-28 w-28 rounded-full bg-[rgba(110,168,255,0.18)] blur-3xl sm:block" />

            <div className="relative grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.85fr)]">
              <div className="space-y-4">
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="ui-brand-shadow relative flex h-16 w-16 shrink-0 items-center justify-center rounded-[1.25rem] bg-[linear-gradient(135deg,#356af6_0%,#5f92ff_100%)] text-white sm:h-20 sm:w-20 sm:rounded-[1.6rem]">
                    <FileText className="h-7 w-7 sm:h-8 sm:w-8" />
                    <motion.span
                      animate={{ y: [-2, -7, -2] }}
                      transition={{ duration: 1.9, ease: 'easeInOut', repeat: Infinity }}
                      className="ui-brand-soft-shadow absolute -right-1.5 -top-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/80 bg-white text-[var(--site-primary)] sm:-right-2 sm:-top-2 sm:h-8 sm:w-8"
                    >
                      <Upload className="h-4 w-4" />
                    </motion.span>
                  </div>
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                      Scan In Progress
                    </p>
                    <h3 className="ui-display text-xl text-slate-950 sm:text-[2rem]">
                      Scanning newly added files...
                    </h3>
                    <p className="max-w-xl text-[13px] leading-relaxed text-slate-600 sm:text-sm">
                      We&apos;re checking pages and color for only the new files before refreshing
                      your review card.
                    </p>
                  </div>
                </div>

                <div className="rounded-[1.4rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f9fbff_0%,#eef5ff_100%)] p-3.5 sm:rounded-[2rem] sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm font-bold text-slate-900">Scan progress</p>
                    <span className="ui-brand-soft-shadow inline-flex w-fit items-center rounded-full border border-[var(--site-border)] bg-white/90 px-3 py-1 text-xs font-bold text-[var(--site-primary)]">
                      {filesToScan.length} new file{filesToScan.length > 1 ? 's' : ''} in queue
                    </span>
                  </div>
                  <div className="mt-3">
                    <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--site-border)] bg-white/95 px-3 py-1 text-xs font-semibold text-[var(--site-primary-strong)]">
                      <Clock3 className="h-3.5 w-3.5 text-[var(--site-primary)]" />
                      {scanCountdownText || 'Estimating scan time...'}
                    </span>
                  </div>

                  <div className="relative mt-4 h-[4.5rem] sm:mt-6 sm:h-20">
                    <div className="absolute left-0 right-0 top-8 h-3 rounded-full bg-white/95 ring-1 ring-[var(--site-border)] shadow-inner sm:top-9" />
                    <motion.div
                      animate={{ width: ['18%', '48%', '36%', '82%'] }}
                      transition={{ duration: 3.4, ease: 'easeInOut', repeat: Infinity }}
                      className="ui-brand-soft-shadow absolute left-0 top-8 h-3 rounded-full bg-[linear-gradient(90deg,#356af6_0%,#5f92ff_52%,#9ec2ff_100%)] sm:top-9"
                    />
                    <motion.div
                      animate={{ left: ['4%', '44%', '28%', '78%'] }}
                      transition={{ duration: 3.4, ease: 'easeInOut', repeat: Infinity }}
                      className="absolute top-1.5 z-10 sm:top-2"
                    >
                      <div className="ui-brand-shadow relative flex h-10 w-10 items-center justify-center rounded-[1rem] border border-[var(--site-border)] bg-white sm:h-12 sm:w-12 sm:rounded-[1.2rem]">
                        <div className="absolute right-0 top-0 h-4 w-4 rounded-bl-xl rounded-tr-[1.2rem] bg-[var(--site-primary-soft)]" />
                        <FileText className="h-5 w-5 text-[var(--site-primary)]" />
                      </div>
                    </motion.div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {scanLoadingStages.map((stage, index) => (
                      <motion.div
                        key={stage}
                        animate={{ opacity: [0.6, 1, 0.6] }}
                        transition={{
                          delay: index * 0.16,
                          duration: 1.7,
                          ease: 'easeInOut',
                          repeat: Infinity,
                        }}
                        className="ui-brand-soft-shadow rounded-[1.15rem] border border-white/85 bg-white/90 px-2.5 py-2.5 text-center sm:rounded-2xl sm:px-3 sm:py-3"
                      >
                        <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full bg-[var(--site-primary-soft)] text-[11px] font-black text-[var(--site-primary)]">
                          {index + 1}
                        </div>
                        <p className="mt-2 text-[11px] font-bold text-slate-900 sm:text-sm">
                          {stage}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="ui-brand-soft-shadow rounded-[1.4rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f9fbff_0%,#eef5ff_100%)] p-4 text-slate-900 sm:rounded-[2rem] sm:p-5">
                <p className="text-xs font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                  Preparing
                </p>
                <h4 className="ui-display mt-2 text-lg sm:text-xl">Your review card is almost ready</h4>
                <p className="mt-2 text-[13px] leading-relaxed text-slate-600 sm:text-sm">
                  A quick summary is on the way so you can confirm the scan before moving to the
                  print setup stage.
                </p>
                <div className="mt-3">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--site-border)] bg-white/95 px-3 py-1 text-[11px] font-semibold text-[var(--site-primary-strong)] sm:text-xs">
                    <Clock3 className="h-3.5 w-3.5 text-[var(--site-primary)]" />
                    {scanEtaText || 'ETA: --:--'}
                  </span>
                </div>

                <div className="mt-4 space-y-2.5 sm:mt-5 sm:space-y-3">
                  {[
                    { label: 'Pages', value: 'Counting...' },
                    { label: 'Color', value: 'Checking...' },
                    { label: 'Setup', value: 'Preparing...' },
                  ].map((item, index) => (
                    <motion.div
                      key={item.label}
                      animate={{ opacity: [0.62, 1, 0.62] }}
                      transition={{
                        delay: index * 0.16,
                        duration: 1.7,
                        ease: 'easeInOut',
                        repeat: Infinity,
                      }}
                      className="flex items-center justify-between rounded-[1.15rem] border border-[var(--site-border)] bg-white px-3 py-2.5 sm:rounded-[1.3rem] sm:px-4 sm:py-3"
                    >
                      <span className="text-[13px] font-semibold text-slate-500 sm:text-sm">
                        {item.label}
                      </span>
                      <span className="text-[13px] font-bold text-slate-900 sm:text-sm">
                        {item.value}
                      </span>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-4 rounded-[1.25rem] border border-[var(--site-border)] bg-white px-4 py-4 sm:mt-5 sm:rounded-[1.5rem]">
                  <p className="text-xs font-black uppercase tracking-[0.22em] text-[var(--site-primary)]">
                    Current File
                  </p>
                  <p className="mt-2 break-words text-[13px] font-semibold leading-relaxed text-slate-900 sm:text-sm">
                    {filesToScan[filesToScan.length - 1] || 'Your upload'}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderScanReviewModal = () => (
    <AnimatePresence>
      {scanReview && !isScanningFiles && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[75] flex items-start justify-center overflow-y-auto bg-slate-950/20 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 10 }}
            className="ui-mobile-surface my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-[1.6rem] border border-[var(--site-border)] bg-white p-4 shadow-2xl shadow-slate-900/10 max-sm:mt-3 sm:max-h-[min(50rem,calc(100dvh-2rem))] sm:rounded-[2rem] sm:p-7"
          >
            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                Scan Ready
              </p>
              <h3 className="ui-display text-xl text-slate-950 sm:text-2xl">Confirm file details</h3>
              <p className="max-w-xl text-sm text-slate-600">
                We checked your upload. Review the page count and color mode below before using
                them in your order.
              </p>
            </div>

            <div className="ui-mobile-card mt-4 rounded-[1.3rem] border border-slate-200 bg-slate-50 p-4 sm:mt-5 sm:rounded-[1.5rem]">
              <p className="text-sm font-bold text-slate-900">
                {scanReview.fileNames.length} file{scanReview.fileNames.length > 1 ? 's' : ''}{' '}
                ready for review
              </p>
              <p className="mt-1 text-xs text-slate-500">Click a file below to remove it from this order.</p>
              <div className="mt-3 space-y-2">
                {submission.fileNames.map((fileName, index) => (
                  <button
                    key={`scan-review-file-${fileName}-${index}`}
                    type="button"
                    onClick={() => handleRemoveSelectedFile(index, true)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-rose-200 hover:bg-rose-50"
                  >
                    <span className="min-w-0 truncate text-xs font-semibold text-slate-700">{fileName}</span>
                    <span className="ml-3 shrink-0 text-[11px] font-bold text-rose-600">Remove</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:mt-5 sm:gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.95fr)]">
              <div className="space-y-4">
                <div className="ui-mobile-card rounded-[1.3rem] border border-slate-200 bg-white p-4 sm:rounded-[1.5rem]">
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">Page count</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {scanReview.pageDetected
                          ? 'Detected from the scan and applied automatically.'
                          : 'Estimated automatically from the uploaded file structure.'}
                      </p>
                    </div>
                    {scanReview.pageDetected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-700">
                        <CheckCircle className="h-3.5 w-3.5" />
                        Auto
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-amber-700">
                        Review
                      </span>
                    )}
                  </div>
                  <div className="mt-4 rounded-[1.45rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f9fbff_0%,#eef5ff_100%)] px-4 py-4 sm:rounded-[1.75rem] sm:px-5">
                    <p className="text-[11px] font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                      New file scanned pages
                    </p>
                    {scanReview.pageDetected ? (
                      <p className="ui-metric mt-2 text-[2rem] leading-none text-slate-950 sm:text-4xl">
                        {latestScannedPages > 0 ? latestScannedPages : scanReview.pageCount}
                      </p>
                    ) : (
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={scanReview.pageCount}
                        onChange={(event) =>
                          setScanReview((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  pageCount: Math.max(1, Number(event.target.value) || 1),
                                }
                              : prev,
                          )
                        }
                        className="ui-site-field ui-metric mt-3 w-full max-w-[13rem] rounded-2xl border border-[var(--site-border-strong)] bg-white px-4 py-3 text-3xl leading-none text-slate-950 sm:text-4xl"
                      />
                    )}
                    <p className="mt-1 text-xs text-slate-500">
                      {scanReview.pageDetected
                        ? 'This is the page count detected from the newly scanned file queue.'
                        : 'Estimated from the uploaded file. Adjust this count before continuing if the document should print more or fewer pages.'}
                    </p>
                  </div>
                </div>

                <div className="ui-mobile-card rounded-[1.3rem] border border-slate-200 bg-white p-4 sm:rounded-[1.5rem]">
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">Color mode</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {scanReview.colorDetected
                          ? 'Detected from the scan. Switch it if needed.'
                          : 'Pick the correct print mode for this upload.'}
                      </p>
                    </div>
                    {scanReview.colorDetected ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-emerald-700">
                        <CheckCircle className="h-3.5 w-3.5" />
                        Auto
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-amber-700">
                        Review
                      </span>
                    )}
                  </div>
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {catalog.colorModes.map((mode) => (
                      <button
                        key={`scan-review-${mode.code}`}
                        type="button"
                        onClick={() =>
                          setScanReview((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  colorDetected: false,
                                  colorModeCode: mode.code,
                                }
                              : prev,
                          )
                        }
                        className={cn(
                          'rounded-2xl border px-4 py-3 text-left text-sm font-bold transition-all',
                          scanReview.colorModeCode === mode.code
                            ? 'ui-brand-shadow border-[var(--site-primary)] bg-[var(--site-primary)] text-white'
                            : 'border-[var(--site-border)] bg-white text-slate-600 hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]',
                        )}
                      >
                        {mode.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="ui-mobile-card ui-brand-soft-shadow rounded-[1.3rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f9fbff_0%,#eef5ff_100%)] p-4 text-slate-900 sm:rounded-[1.5rem] sm:p-5">
                <p className="text-xs font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                  Scan Preview
                </p>
                <p className="ui-display mt-3 text-lg leading-tight sm:text-2xl">
                  Ready for print setup
                </p>
                <div className="mt-4 space-y-3 text-sm text-slate-700 sm:mt-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-slate-500">New file scanned pages</span>
                    <span className="text-right font-bold">
                      {latestScannedPages > 0 ? latestScannedPages : scanReview.pageCount}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-slate-500">Total page count</span>
                    <span className="text-right font-bold">{scanReview.pageCount}</span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-slate-500">Color</span>
                    <span className="max-w-[10rem] text-right font-bold sm:max-w-none">
                      {scanReviewColorOption?.label || settings.colorMode || 'Select a mode'}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-slate-500">Copies</span>
                    <span className="text-right font-bold">x{settings.copies}</span>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-slate-500">Files</span>
                    <span className="max-w-[10rem] text-right font-bold sm:max-w-none">
                      {scanReview.fileNames.length}
                    </span>
                  </div>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-slate-600">
                  Billing summary will appear in the next stage after you confirm these scan
                  results.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={handleDismissScanReview}
                className={`w-full rounded-2xl px-5 py-3 text-sm font-bold sm:w-auto ${secondaryButtonClass}`}
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={handleApplyScanReview}
                className={`w-full rounded-2xl px-5 py-3 text-sm font-bold sm:w-auto ${primaryButtonClass}`}
              >
                Proceed to stage 2
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const renderBillingReviewModal = () => (
    <AnimatePresence>
      {billingReviewOpen && step === 2 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[76] flex items-start justify-center overflow-y-auto bg-slate-950/20 p-3 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 10 }}
            className="ui-mobile-surface my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-3xl flex-col overflow-hidden overscroll-contain rounded-[1.6rem] border border-[var(--site-border)] bg-white shadow-2xl shadow-slate-900/10 max-sm:mt-3 sm:max-h-[min(52rem,calc(100dvh-2rem))] sm:rounded-[2rem]"
          >
            <div className="border-b border-slate-100 px-4 py-4 sm:px-7 sm:py-6">
              <div className="space-y-2">
                <p className="text-xs font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                  Review Billing
                </p>
                <h3 className="ui-display text-lg text-slate-950 sm:text-2xl">
                  Does this setup look right?
                </h3>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
                  Review the print setup and estimated amount before proceeding to payment.
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-5 pt-4 sm:px-7 sm:pb-7 sm:pt-5">
              <div className="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
                <div className="ui-mobile-card ui-brand-soft-shadow order-1 rounded-[1.3rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f9fbff_0%,#eef5ff_100%)] p-4 text-slate-900 sm:order-2 sm:rounded-[1.6rem] sm:p-5">
                  <p className="text-xs font-black uppercase tracking-[0.28em] text-[var(--site-primary)]">
                    Billing Summary
                  </p>
                  <p className="ui-metric mt-3 text-3xl text-[var(--site-primary)]">
                    {formatCurrency(estimateBreakdown.total)}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    If the amount looks correct, you can continue to the payment stage.
                  </p>

                  <div className="mt-4 space-y-2.5 text-[13px] sm:mt-5 sm:space-y-3 sm:text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500">Price</span>
                      <span className="text-right font-bold">
                        {formatCurrency(estimateBreakdown.printRate)} / {printRateUnitLabel}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500">Pages</span>
                      <span className="text-right font-bold">{estimateBreakdown.pageCount}</span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500">Printed Sheets</span>
                      <span className="text-right font-bold">{sheetsPerCopyLabel}</span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500">Copies</span>
                      <span className="text-right font-bold">x{estimateBreakdown.copies}</span>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500">Base Print Cost</span>
                      <span className="text-right font-bold">
                        {formatCurrency(estimateBreakdown.printCost)}
                      </span>
                    </div>
                    {estimateBreakdown.finishingFee > 0 && (
                      <div className="flex items-start justify-between gap-3">
                        <span className="text-slate-300">{settings.finishing} Fee</span>
                        <span className="text-right font-bold">
                          {formatCurrency(estimateBreakdown.finishingFee)}
                        </span>
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3 border-t border-[var(--site-border)] pt-3">
                      <span className="text-slate-700">Estimated Total</span>
                      <span className="ui-metric text-right text-lg text-[var(--site-primary)]">
                        {formatCurrency(estimateBreakdown.total)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="ui-mobile-card order-2 rounded-[1.3rem] border border-slate-200 bg-white p-3.5 sm:order-1 sm:rounded-[1.6rem] sm:p-5">
                  <p className="text-xs font-black uppercase tracking-[0.22em] text-slate-400">
                    Print Setup
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:gap-3">
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Paper Size
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{settings.paperSize}</p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Color
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{settings.colorMode}</p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Print Side
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{settings.printSide}</p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Orientation
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{settings.orientation}</p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Finishing
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {settings.finishing || 'None'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Copies
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">x{settings.copies}</p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Pages
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {estimateBreakdown.pageCount}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 sm:rounded-2xl sm:px-4 sm:py-3">
                      <p className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-400 sm:text-[11px]">
                        Printed Sheets
                      </p>
                      <p className="mt-1 text-sm font-bold text-slate-900">{sheetsPerCopyLabel}</p>
                    </div>
                  </div>
                  {settings.printSideCode === 'double' && (
                    <p className="mt-3 rounded-xl border border-[var(--site-border)] bg-[var(--site-primary-soft)] px-3 py-2.5 text-xs leading-relaxed text-[var(--site-primary-strong)] sm:mt-4 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm">
                      Double-sided printing reduces the billed sheet count.{' '}
                      {estimateBreakdown.pageCount} page{estimateBreakdown.pageCount === 1 ? '' : 's'}{' '}
                      will print on {sheetsPerCopyLabel} per copy.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-7 sm:py-5">
              <div className="grid grid-cols-2 gap-3 sm:flex sm:justify-end">
                <button
                  type="button"
                  onClick={handleDismissBillingReview}
                  className={`w-full rounded-2xl px-4 py-3 text-sm font-bold sm:w-auto sm:px-5 ${secondaryButtonClass}`}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBillingReview}
                  className={`w-full rounded-2xl px-4 py-3 text-sm font-bold sm:w-auto sm:px-5 ${primaryButtonClass}`}
                >
                  Proceed
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="print-request-page ui-interaction-page mx-auto max-w-4xl px-1 sm:px-0">
      {renderStepIndicator()}

      <div
        className={cn(
          'grid grid-cols-1 gap-6',
          step === 1 ? 'lg:gap-0' : 'lg:grid-cols-3 lg:gap-8',
        )}
      >
        <div className="space-y-6 lg:col-span-2 lg:space-y-8">
          {!isCatalogReady && (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
              This order form is live-data only. Finish the Supabase catalog setup before accepting
              orders.
            </div>
          )}

          <AnimatePresence mode="wait">
            {step === 1 && renderStepOne()}
            {step === 2 && renderStepTwo()}
            {step === 3 && renderStepThree()}
          </AnimatePresence>

          {submitError && (
            <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {submitError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-between sm:pt-8">
            <button
              onClick={() => (step > 1 ? setStep(step - 1) : navigate('/'))}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 font-bold text-slate-600 transition-colors hover:bg-[var(--site-primary-soft)] sm:w-auto"
            >
              <ChevronLeft className="w-5 h-5" />
              {step === 1 ? 'Cancel' : 'Back'}
            </button>
            <button
              onClick={() => void handleNextStep()}
              disabled={
                (step === 1 &&
                  (!canProceedFromStepOne ||
                    !isCatalogReady ||
                    isUploadingFiles ||
                    isScanningFiles ||
                    Boolean(scanReview))) ||
                (step === 2 && billingReviewOpen) ||
                (step === 3 && (!selectedPaymentMethod || missingPaymentProof)) ||
                isSubmitting
              }
              className="ui-brand-shadow flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--site-primary)] px-8 py-3 font-bold text-white transition-colors hover:bg-[var(--site-primary-strong)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {step === 3
                ? isSubmitting
                  ? 'Submitting...'
                  : missingPaymentProof
                    ? 'Upload Receipt First'
                  : 'Submit Order'
                : step === 2
                  ? 'Review Before Payment'
                : step === 1 && isUploadingFiles
                  ? 'Uploading...'
                : step === 1 && isScanningFiles
                  ? 'Scanning...'
                  : 'Next Step'}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {step > 1 ? renderSummary() : null}
      </div>

      {renderScanOverlay()}
      {renderScanReviewModal()}
      {renderBillingReviewModal()}
    </div>
  );
};
