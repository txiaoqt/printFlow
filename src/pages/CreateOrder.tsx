import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  CreditCard,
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
import { calculateEstimate, getDefaultPaymentMethod, getDefaultPrintSettings } from '../constants';
import { useApp } from '../store';
import { CatalogOption, PaymentStatus, SubmissionType, UserType } from '../types';
import { cn, formatCurrency } from '../utils';

const FILE_ACCEPT = '.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt';

function buildFileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`;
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
    type: SubmissionType;
  }>({
    fileNames: [],
    files: [],
    pageCount: 1,
    type: SubmissionType.FILE,
  });

  const [settings, setSettings] = useState(() => getDefaultPrintSettings(catalog));
  const [paymentMethodCode, setPaymentMethodCode] = useState(defaultPaymentMethod?.code ?? '');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);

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

  const selectedPaymentMethod =
    catalog.paymentMethods.find((method) => method.code === paymentMethodCode) ??
    defaultPaymentMethod ??
    null;
  const selectedFinishingOption =
    catalog.finishingOptions.find((option) => option.code === settings.finishingCode) ?? undefined;
  const finishingEstimateNote = getFinishingEstimateNote(
    selectedFinishingOption,
    settings.paperSizeCode,
    settings.paperSize || 'the selected paper size',
  );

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
      link: type === SubmissionType.LINK ? prev.link : '',
      note: type === SubmissionType.NOTE ? prev.note : '',
      type,
    }));
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from<File>(event.target.files ?? []);
    if (selectedFiles.length === 0) {
      return;
    }

    setSubmission((prev) => ({
      ...prev,
      fileNames: (() => {
        const nextFileNames = [...prev.fileNames];
        const seen = new Set(prev.files.map(buildFileKey));

        for (const file of selectedFiles) {
          const key = buildFileKey(file);
          if (seen.has(key)) {
            continue;
          }

          seen.add(key);
          nextFileNames.push(file.name);
        }

        return nextFileNames;
      })(),
      files: (() => {
        const nextFiles = [...prev.files];
        const seen = new Set(prev.files.map(buildFileKey));

        for (const file of selectedFiles) {
          const key = buildFileKey(file);
          if (seen.has(key)) {
            continue;
          }

          seen.add(key);
          nextFiles.push(file);
        }

        return nextFiles;
      })(),
    }));

    event.target.value = '';
  };

  const handleRemoveSelectedFile = (indexToRemove: number) => {
    setSubmission((prev) => ({
      ...prev,
      fileNames: prev.fileNames.filter((_, index) => index !== indexToRemove),
      files: prev.files.filter((_, index) => index !== indexToRemove),
    }));
  };

  const handleClearSelectedFiles = () => {
    setSubmission((prev) => ({
      ...prev,
      fileNames: [],
      files: [],
    }));
  };

  const handleSubmit = async () => {
    setSubmitError('');

    if (!isCatalogReady || !selectedPaymentMethod) {
      setSubmitError('Print configuration is not available yet. Please ask the admin to finish setup.');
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
          selectedPaymentMethod.code === 'gcash'
            ? PaymentStatus.PENDING_VERIFICATION
            : PaymentStatus.UNPAID,
        pricingBreakdown: estimateBreakdown,
        settings,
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

  const renderStepIndicator = () => (
    <div className="mb-8 flex items-center justify-center gap-2 sm:mb-12 sm:gap-4">
      {[1, 2, 3].map((currentStep) => (
        <React.Fragment key={currentStep}>
          <div
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-all sm:h-10 sm:w-10 sm:text-base',
              step === currentStep
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-110'
                : step > currentStep
                  ? 'bg-green-500 text-white'
                  : 'bg-slate-200 text-slate-500',
            )}
          >
            {step > currentStep ? <CheckCircle className="w-6 h-6" /> : currentStep}
          </div>
          {currentStep < 3 && (
            <div
              className={cn(
                'h-1 w-6 rounded-full sm:w-12',
                step > currentStep ? 'bg-green-500' : 'bg-slate-200',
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
      <section className="space-y-5 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:space-y-6 sm:rounded-3xl sm:p-6">
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 sm:text-xl">
          <User className="w-5 h-5 text-indigo-500" />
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
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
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
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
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
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
              placeholder="your@email.com"
            />
          </div>
        </div>
      </section>

      <section className="space-y-5 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:space-y-6 sm:rounded-3xl sm:p-6">
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 sm:text-xl">
          <Upload className="w-5 h-5 text-indigo-500" />
          Submission Method
        </h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 sm:gap-4">
          {submissionOptions.map((item) => (
            <button
              key={item.type}
              onClick={() => handleSubmissionTypeChange(item.type)}
              className={cn(
                'flex flex-col items-center gap-2 rounded-2xl border-2 p-3 transition-all sm:p-4',
                submission.type === item.type
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700 shadow-md'
                  : 'border-slate-100 hover:border-indigo-200 text-slate-500',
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
                onChange={handleFileChange}
                className="sr-only"
                multiple
                accept={submission.type === SubmissionType.FILE ? FILE_ACCEPT : 'image/*'}
              />
              <label
                htmlFor="submission-files-input"
                className="block cursor-pointer rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center transition-colors hover:border-indigo-400 sm:p-8"
              >
                <div className="space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-700">
                    {submission.fileNames.length > 0 ? 'Add another file' : 'Choose one or more files'}
                  </p>
                  <p className="text-xs text-slate-400">
                    {submission.type === SubmissionType.FILE
                      ? 'PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, and TXT supported'
                      : 'JPG, PNG, WEBP, and other images supported'}
                  </p>
                </div>
              </label>

              {submission.fileNames.length > 0 && (
                <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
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
                        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
                      >
                        <Plus className="h-4 w-4" />
                        Add more files
                      </label>
                      <button
                        type="button"
                        onClick={handleClearSelectedFiles}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:border-rose-200 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                        Clear all
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {submission.fileNames.map((fileName, index) => (
                      <div
                        key={`${fileName}-${index}`}
                        className="flex flex-col gap-3 rounded-xl border border-white bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {submission.type === SubmissionType.FILE ? (
                            <FileText className="h-5 w-5 shrink-0 text-indigo-600" />
                          ) : (
                            <ImageIcon className="h-5 w-5 shrink-0 text-indigo-600" />
                          )}
                          <p className="truncate text-sm font-semibold text-slate-700">{fileName}</p>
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
                    ))}
                  </div>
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
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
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
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
                placeholder="Describe your request..."
              />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_220px] gap-4">
          <div className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              Page Count
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Enter the actual number of pages to print. PrintFlow now calculates pricing only from
              the data you provide and the live Supabase settings.
            </p>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-semibold text-slate-600">Number of Pages</label>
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
              className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
            />
          </div>
        </div>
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
      <section className="space-y-6 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:space-y-8 sm:rounded-3xl sm:p-6">
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 sm:text-xl">
          <Settings className="w-5 h-5 text-indigo-500" />
          Print Configuration
        </h3>

        {!isCatalogReady && (
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
            Print settings are not available yet. Configure the catalog in Supabase first.
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 sm:gap-6">
          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Paper Size</label>
            <div className="grid grid-cols-3 gap-2">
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
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-500 border-slate-100 hover:border-indigo-200',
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
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-500 border-slate-100 hover:border-indigo-200',
                  )}
                >
                  {mode.label}
                </button>
              ))}
            </div>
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
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-500 border-slate-100 hover:border-indigo-200',
                  )}
                >
                  {side.code === 'single' ? 'Single' : side.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm font-bold text-slate-700">Number of Copies</label>
            <div className="flex w-full items-center justify-between gap-4 rounded-xl bg-slate-50 p-2 sm:w-fit sm:justify-start">
              <button
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    copies: Math.max(1, prev.copies - 1),
                  }))
                }
                className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-indigo-600"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-lg font-bold w-8 text-center">{settings.copies}</span>
              <button
                onClick={() => setSettings((prev) => ({ ...prev, copies: prev.copies + 1 }))}
                className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-indigo-600"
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
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-500 border-slate-100 hover:border-indigo-200',
                  )}
                >
                  {orientation.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <label className="text-sm font-bold text-slate-700">Finishing Options</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-500 border-slate-100 hover:border-indigo-200',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {finishingEstimateNote && (
              <p className="rounded-2xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-700">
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
            className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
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
      <section className="space-y-6 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:space-y-8 sm:rounded-3xl sm:p-6">
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-900 sm:text-xl">
          <CreditCard className="w-5 h-5 text-indigo-500" />
          Payment Method
        </h3>

        {!selectedPaymentMethod && (
          <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
            No payment method is active yet. Ask the admin to enable at least one payment option.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {catalog.paymentMethods.map((method) => (
            <button
              key={method.code}
              onClick={() => setPaymentMethodCode(method.code)}
              className={cn(
                'flex flex-col items-center gap-4 rounded-2xl border-2 p-4 transition-all sm:p-6',
                paymentMethodCode === method.code
                  ? 'border-indigo-600 bg-indigo-50'
                  : 'border-slate-100 hover:border-indigo-200',
              )}
            >
              <div
                className={cn(
                  'w-12 h-12 rounded-xl flex items-center justify-center',
                  paymentMethodCode === method.code
                    ? method.isOnline
                      ? 'bg-blue-600 text-white'
                      : 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-500',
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
            className="space-y-5 rounded-2xl bg-blue-50 p-4 sm:space-y-6 sm:p-6"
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
                <p className="text-sm font-bold text-blue-900">Scan to Pay</p>
                <p className="text-xl font-black text-blue-600 sm:text-2xl">
                  {formatCurrency(estimateBreakdown.total)}
                </p>
                <p className="text-xs text-blue-700 font-medium">
                  Account: {selectedPaymentMethod.accountName || 'PrintFlow Shop'} (
                  {selectedPaymentMethod.accountNumber || '0912 345 6789'})
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-sm font-bold text-blue-900">Upload Proof of Payment</label>
              <div className="relative group">
                <input
                  type="file"
                  onChange={(event) => setPaymentProof(event.target.files?.[0] || null)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                  accept="image/*"
                />
                <div className="bg-white border-2 border-dashed border-blue-200 rounded-xl p-4 text-center group-hover:border-blue-400 transition-colors">
                  {paymentProof ? (
                    <p className="text-sm font-bold text-blue-600 truncate">{paymentProof.name}</p>
                  ) : (
                    <p className="text-sm text-blue-400 font-medium">
                      Click to upload screenshot
                    </p>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </section>
    </motion.div>
  );

  const renderSummary = () => (
    <div className="space-y-4 sm:space-y-6">
      <div className="rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm lg:sticky lg:top-24 sm:rounded-3xl sm:p-6">
        <h4 className="font-bold text-slate-900 mb-6 pb-4 border-b border-slate-100">
          Billing Summary
        </h4>

        <div className="space-y-4 mb-8">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">{settings.colorMode || 'Print Rate'}</span>
            <span className="font-semibold text-slate-900">
              {formatCurrency(estimateBreakdown.printRate)} / page
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Pages</span>
            <span className="font-semibold text-slate-900">{estimateBreakdown.pageCount}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Copies</span>
            <span className="font-semibold text-slate-900">x{estimateBreakdown.copies}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Base Print Cost</span>
            <span className="font-semibold text-slate-900">
              {formatCurrency(estimateBreakdown.printCost)}
            </span>
          </div>
          {settings.printSideCode === 'double' && (
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">Double-Sided Pricing</span>
              <span className="font-semibold text-slate-900">Same per-page rate</span>
            </div>
          )}
          {estimateBreakdown.finishingFee > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-slate-500">{settings.finishing} Fee</span>
              <span className="font-semibold text-slate-900">
                {formatCurrency(estimateBreakdown.finishingFee)}
              </span>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-slate-500 font-medium">Estimated Total</span>
            <span className="text-xl font-black text-indigo-600 sm:text-2xl">
              {formatCurrency(estimateBreakdown.total)}
            </span>
          </div>
          <p className="text-[10px] text-slate-400 text-center uppercase tracking-wider font-bold">
            Final price may still be reviewed by staff
          </p>
        </div>
      </div>

      <div className="bg-indigo-50 p-4 rounded-2xl flex items-start gap-3">
        <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
        <p className="text-xs text-indigo-700 leading-relaxed">
          Guest reference numbers are saved automatically on the current device for easier order
          tracking later.
        </p>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto">
      {renderStepIndicator()}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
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
              className="flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 font-bold text-slate-600 transition-colors hover:bg-slate-100 sm:w-auto"
            >
              <ChevronLeft className="w-5 h-5" />
              {step === 1 ? 'Cancel' : 'Back'}
            </button>
            <button
              onClick={() => (step < 3 ? setStep(step + 1) : void handleSubmit())}
              disabled={
                (step === 1 && (!canProceedFromStepOne || !isCatalogReady)) ||
                (step === 3 && !selectedPaymentMethod) ||
                isSubmitting
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-8 py-3 font-bold text-white shadow-lg shadow-indigo-100 transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {step === 3 ? (isSubmitting ? 'Submitting...' : 'Submit Order') : 'Next Step'}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {renderSummary()}
      </div>
    </div>
  );
};
