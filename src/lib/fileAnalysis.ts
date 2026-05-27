import type { SubmissionFileEntry } from '../types';

export type DetectedColorModeCode = 'bw' | 'colored' | 'unknown';
export type ScanStatus = 'ready' | 'needs_review' | 'unavailable';

export interface FileScanResult {
  colorModeCode: DetectedColorModeCode;
  colorStatus: ScanStatus;
  fileName: string;
  pageCount?: number;
  pageCountStatus: ScanStatus;
  warnings?: string[];
}

export interface SubmissionScanResult {
  colorModeCode: DetectedColorModeCode;
  colorStatus: ScanStatus;
  fileResults: FileScanResult[];
  manualColorFiles: string[];
  manualPageFiles: string[];
  pageCount?: number;
  pageCountStatus: ScanStatus;
  warnings: string[];
}

export async function estimateStoredSubmissionScanSeconds(
  storedFiles: SubmissionFileEntry[],
): Promise<number | null> {
  if (storedFiles.length === 0 || import.meta.env.DEV) {
    return null;
  }

  try {
    const response = await fetch('/api/scan_eta', {
      body: JSON.stringify({
        storedFiles: storedFiles.map((file) => ({
          bucket: file.bucket,
          lastModified: file.lastModified,
          name: file.name,
          path: file.path,
          size: file.size,
        })),
      }),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return null;
    }

    const payload = await response.json();
    const seconds =
      payload && typeof payload === 'object' ? (payload as { estimatedSeconds?: unknown }).estimatedSeconds : null;

    return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
      ? Math.round(seconds)
      : null;
  } catch {
    return null;
  }
}

const COMMON_IMAGE_EXTENSIONS = new Set([
  'avif',
  'bmp',
  'gif',
  'jpeg',
  'jpg',
  'png',
  'svg',
  'webp',
]);
const OFFICE_IMAGE_EXTENSIONS = new Set(['bmp', 'gif', 'jpeg', 'jpg', 'png', 'webp']);
const MAX_SERVER_SCAN_BYTES = import.meta.env.DEV ? 25_000_000 : 4_000_000;

const LATIN_DECODER = new TextDecoder('latin1');
const UTF8_DECODER = new TextDecoder();
const fileScanResultCache = new Map<string, FileScanResult>();
const fileScanPromiseCache = new Map<string, Promise<FileScanResult>>();
const storedFileScanResultCache = new Map<string, FileScanResult>();
type ZipEntry = { compressionMethod: number; data: Uint8Array };
type ZipEntries = Map<string, ZipEntry>;

export function getCachedSubmissionScanResult(files: File[]): SubmissionScanResult | null {
  if (files.length === 0) {
    return buildSubmissionScanResult([]);
  }

  const fileResults = files.map((file) => fileScanResultCache.get(getFileScanCacheKey(file)));
  if (fileResults.some((result) => !result)) {
    return null;
  }

  return buildSubmissionScanResult(fileResults as FileScanResult[]);
}

export async function scanSubmissionFiles(files: File[]): Promise<SubmissionScanResult> {
  if (files.length === 0) {
    return buildSubmissionScanResult([]);
  }

  const orderedResults: Array<FileScanResult | null> = new Array(files.length).fill(null);
  const documentFiles: Array<{ file: File; index: number }> = [];
  const imageFiles: Array<{ file: File; index: number }> = [];

  files.forEach((file, index) => {
    const cachedResult = fileScanResultCache.get(getFileScanCacheKey(file));
    if (cachedResult) {
      orderedResults[index] = cachedResult;
      return;
    }

    if (isImageFile(file)) {
      imageFiles.push({ file, index });
      return;
    }

    documentFiles.push({ file, index });
  });

  if (documentFiles.length > 0) {
    const serverResult = await requestServerFileScan(documentFiles.map((entry) => entry.file));
    const documentResults =
      serverResult?.fileResults.length === documentFiles.length
        ? documentFiles.map((entry, resultIndex) =>
            cacheFileScanResult(entry.file, serverResult.fileResults[resultIndex]),
          )
        : await Promise.all(documentFiles.map((entry) => scanFileWithCache(entry.file)));

    documentFiles.forEach((entry, resultIndex) => {
      orderedResults[entry.index] = documentResults[resultIndex];
    });
  }

  if (imageFiles.length > 0) {
    const imageResults = await Promise.all(imageFiles.map((entry) => scanFileWithCache(entry.file)));
    imageFiles.forEach((entry, resultIndex) => {
      orderedResults[entry.index] = imageResults[resultIndex];
    });
  }

  return buildSubmissionScanResult(
    orderedResults.map((result, index) => result ?? createManualReviewResult(files[index].name)),
  );
}

export async function scanStoredSubmissionFiles(
  storedFiles: SubmissionFileEntry[],
): Promise<SubmissionScanResult | null> {
  if (storedFiles.length === 0 || import.meta.env.DEV) {
    return null;
  }

  try {
    const orderedResults: Array<FileScanResult | null> = new Array(storedFiles.length).fill(null);
    const uncachedFiles: Array<{ file: SubmissionFileEntry; index: number }> = [];

    storedFiles.forEach((file, index) => {
      const cachedResult = storedFileScanResultCache.get(getStoredFileScanCacheKey(file));
      if (cachedResult) {
        orderedResults[index] = cachedResult;
        return;
      }

      uncachedFiles.push({ file, index });
    });

    if (uncachedFiles.length === 0) {
      return buildSubmissionScanResult(orderedResults as FileScanResult[]);
    }

    const response = await fetch('/api/scan_upload', {
      body: JSON.stringify({
        storedFiles: uncachedFiles.map(({ file }) => ({
          bucket: file.bucket,
          lastModified: file.lastModified,
          name: file.name,
          path: file.path,
          size: file.size,
        })),
      }),
      headers: {
        'Content-Type': 'application/json',
      },
      method: 'POST',
    });

    if (!response.ok) {
      const message = await readScanErrorMessage(
        response,
        'The storage-based scan request failed.',
      );
      throw new Error(message);
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      const message = await readScanErrorMessage(
        response,
        'The storage-based scan returned an unexpected response.',
      );
      throw new Error(message);
    }

    const payload = await response.json();
    const normalized = normalizeSubmissionScanResult(
      payload,
      uncachedFiles.map(({ file }) => file.name),
    );
    if (!normalized || normalized.fileResults.length !== uncachedFiles.length) {
      throw new Error('The storage-based scan returned an incomplete result.');
    }

    uncachedFiles.forEach(({ file, index }, resultIndex) => {
      const result = normalized.fileResults[resultIndex];
      if (!result) {
        return;
      }

      storedFileScanResultCache.set(getStoredFileScanCacheKey(file), result);
      orderedResults[index] = result;
    });

    return buildSubmissionScanResult(
      orderedResults.map(
        (result, index) => result ?? createManualReviewResult(storedFiles[index].name),
      ),
    );
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }

    throw new Error('The storage-based scan could not be completed.');
  }
}

async function readScanErrorMessage(response: Response, fallbackMessage: string) {
  const bodyText = await response.text().catch(() => '');
  if (!bodyText) {
    return fallbackMessage;
  }

  try {
    const payload = JSON.parse(bodyText);
    if (
      payload &&
      typeof payload === 'object' &&
      typeof (payload as { error?: unknown }).error === 'string'
    ) {
      return (payload as { error: string }).error;
    }
  } catch {
    // Fall through to plain-text handling below.
  }

  const compactText = bodyText.replace(/\s+/g, ' ').trim();
  if (!compactText) {
    return fallbackMessage;
  }

  const isHtml = compactText.startsWith('<!doctype html') || compactText.startsWith('<html');
  if (isHtml) {
    return `${fallbackMessage} The deployment returned an HTML error page before the scanner could respond. Check the Vercel function logs for /api/scan_upload.`;
  }

  return compactText.length > 280 ? `${compactText.slice(0, 277)}...` : compactText;
}

function getFileScanCacheKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function getStoredFileScanCacheKey(file: SubmissionFileEntry) {
  return [
    file.bucket ?? '',
    file.path ?? '',
    file.name,
    file.size ?? '',
    file.lastModified ?? '',
  ].join(':');
}

function cacheFileScanResult(file: File, result: FileScanResult) {
  const cacheKey = getFileScanCacheKey(file);
  fileScanResultCache.set(cacheKey, result);
  return result;
}

async function requestServerFileScan(files: File[]) {
  if (files.length === 0) {
    return null;
  }

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  if (totalBytes > MAX_SERVER_SCAN_BYTES) {
    return null;
  }

  const formData = new FormData();
  files.forEach((file) => {
    formData.append('files', file, file.name);
  });

  try {
    const response = await fetch('/api/scan_upload', {
      body: formData,
      method: 'POST',
    });

    if (!response.ok) {
      return null;
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return null;
    }

    const payload = await response.json();
    return normalizeSubmissionScanResult(payload, files);
  } catch {
    return null;
  }
}

function normalizeSubmissionScanResult(
  payload: unknown,
  files: Array<File | string>,
): SubmissionScanResult | null {
  if (!payload || typeof payload !== 'object' || !Array.isArray((payload as any).fileResults)) {
    return null;
  }

  const rawFileResults = (payload as { fileResults: unknown[] }).fileResults;
  if (rawFileResults.length !== files.length) {
    return null;
  }

  const fileResults = rawFileResults.map((result, index) =>
    normalizeFileScanResult(result, typeof files[index] === 'string' ? files[index] : files[index].name),
  );

  return buildSubmissionScanResult(fileResults);
}

function normalizeFileScanResult(result: unknown, fallbackFileName: string): FileScanResult {
  const source = result && typeof result === 'object' ? (result as Record<string, unknown>) : {};
  const colorModeCode =
    source.colorModeCode === 'bw' || source.colorModeCode === 'colored'
      ? source.colorModeCode
      : 'unknown';
  const colorStatus =
    source.colorStatus === 'ready' ||
    source.colorStatus === 'needs_review' ||
    source.colorStatus === 'unavailable'
      ? source.colorStatus
      : colorModeCode === 'unknown'
        ? 'needs_review'
        : 'ready';
  const pageCount =
    typeof source.pageCount === 'number' && Number.isFinite(source.pageCount) && source.pageCount > 0
      ? Math.round(source.pageCount)
      : undefined;
  const pageCountStatus =
    source.pageCountStatus === 'ready' ||
    source.pageCountStatus === 'needs_review' ||
    source.pageCountStatus === 'unavailable'
      ? source.pageCountStatus
      : typeof pageCount === 'number'
        ? 'ready'
        : 'needs_review';
  const warnings = Array.isArray(source.warnings)
    ? source.warnings.filter((warning): warning is string => typeof warning === 'string' && warning.trim().length > 0)
    : [];

  return {
    colorModeCode,
    colorStatus,
    fileName: typeof source.fileName === 'string' && source.fileName ? source.fileName : fallbackFileName,
    pageCount,
    pageCountStatus,
    warnings,
  };
}

async function scanFileSafely(file: File) {
  try {
    return await scanFile(file);
  } catch {
    return createManualReviewResult(file.name);
  }
}

async function scanFileWithCache(file: File) {
  const cacheKey = getFileScanCacheKey(file);
  const cachedResult = fileScanResultCache.get(cacheKey);
  if (cachedResult) {
    return cachedResult;
  }

  const cachedPromise = fileScanPromiseCache.get(cacheKey);
  if (cachedPromise) {
    return cachedPromise;
  }

  const scanPromise = scanFileSafely(file)
    .then((result) => cacheFileScanResult(file, result))
    .finally(() => {
      fileScanPromiseCache.delete(cacheKey);
    });

  fileScanPromiseCache.set(cacheKey, scanPromise);
  return scanPromise;
}

function buildSubmissionScanResult(fileResults: FileScanResult[]): SubmissionScanResult {
  const manualPageFiles = fileResults
    .filter(
      (result) => result.pageCountStatus !== 'ready' || typeof result.pageCount !== 'number',
    )
    .map((result) => result.fileName);
  const manualColorFiles = fileResults
    .filter((result) => result.colorStatus !== 'ready')
    .map((result) => result.fileName);
  const hasConfirmedColor = fileResults.some(
    (result) => result.colorStatus === 'ready' && result.colorModeCode === 'colored',
  );
  const hasKnownColorForAllFiles =
    fileResults.length > 0 &&
    fileResults.every(
      (result) => result.colorStatus === 'ready' && result.colorModeCode !== 'unknown',
    );
  const pageCount =
    manualPageFiles.length === 0
      ? fileResults.reduce((total, result) => total + (result.pageCount ?? 0), 0)
      : undefined;
  const warnings = Array.from(
    new Set(
      fileResults.flatMap((result) => result.warnings ?? []).filter((warning) => warning.trim().length > 0),
    ),
  );

  return {
    colorModeCode: hasConfirmedColor ? 'colored' : hasKnownColorForAllFiles ? 'bw' : 'unknown',
    colorStatus:
      fileResults.length === 0
        ? 'unavailable'
        : manualColorFiles.length > 0
          ? 'needs_review'
          : 'ready',
    fileResults,
    manualColorFiles,
    manualPageFiles,
    pageCount,
    pageCountStatus:
      fileResults.length === 0
        ? 'unavailable'
        : manualPageFiles.length > 0
          ? 'needs_review'
          : 'ready',
    warnings,
  };
}

async function scanFile(file: File): Promise<FileScanResult> {
  try {
    if (isImageFile(file)) {
      return scanImageFile(file);
    }

    if (isPdfFile(file)) {
      return scanPdfFile(file);
    }

    const extension = getFileExtension(file.name);

    if (extension === 'docx') {
      return scanDocxFile(file);
    }

    if (extension === 'pptx') {
      return scanPptxFile(file);
    }
  } catch {
    return createManualReviewResult(file.name);
  }

  return createManualReviewResult(file.name);
}

function createManualReviewResult(fileName: string): FileScanResult {
  return {
    colorModeCode: 'unknown',
    colorStatus: 'unavailable',
    fileName,
    pageCountStatus: 'unavailable',
    warnings: [],
  };
}

async function scanPdfFile(file: File): Promise<FileScanResult> {
  const buffer = await file.arrayBuffer();
  const source = LATIN_DECODER.decode(buffer).replace(/\0/g, '');
  const pageCount = countPdfPages(source);
  const colorModeCode = detectPdfColorMode(source);

  return {
    colorModeCode,
    colorStatus: colorModeCode === 'unknown' ? 'needs_review' : 'ready',
    fileName: file.name,
    pageCount,
    pageCountStatus: typeof pageCount === 'number' ? 'ready' : 'needs_review',
    warnings: [],
  };
}

async function scanOpenXmlFile(file: File, matcher: RegExp): Promise<FileScanResult> {
  const appXml = await readZipTextEntry(file, 'docProps/app.xml');
  const pageCount = appXml ? extractCount(appXml, matcher) : undefined;

  return {
    colorModeCode: 'unknown',
    colorStatus: 'unavailable',
    fileName: file.name,
    pageCount,
    pageCountStatus: typeof pageCount === 'number' ? 'ready' : 'needs_review',
    warnings: [],
  };
}

async function scanDocxFile(file: File): Promise<FileScanResult> {
  const entries = await readZipEntries(file);
  const appXml = await readZipTextEntryFromEntries(entries, 'docProps/app.xml');
  const documentXml = await readZipTextEntryFromEntries(entries, 'word/document.xml');
  const pageCount = estimateDocxPageCount(appXml, documentXml);
  const colorModeCode = await detectDocxColorMode(entries, documentXml);

  return {
    colorModeCode,
    colorStatus: 'needs_review',
    fileName: file.name,
    pageCount,
    pageCountStatus: 'needs_review',
    warnings: [],
  };
}

async function scanPptxFile(file: File): Promise<FileScanResult> {
  return scanOpenXmlFile(file, /<Slides>(\d+)<\/Slides>/i);
}

async function scanImageFile(file: File): Promise<FileScanResult> {
  const colorModeCode = await detectImageColorMode(file);

  return {
    colorModeCode,
    colorStatus: colorModeCode === 'unknown' ? 'needs_review' : 'ready',
    fileName: file.name,
    pageCount: 1,
    pageCountStatus: 'ready',
  };
}

function countPdfPages(source: string) {
  const pageMatches = source.match(/\/Type\s*\/Page\b/g);
  if (pageMatches?.length) {
    return pageMatches.length;
  }

  const treeCounts = [...source.matchAll(/\/Count\s+(\d+)/g)]
    .map((match) => Number(match[1]))
    .filter((value) => Number.isFinite(value) && value > 0);

  return treeCounts.length > 0 ? Math.max(...treeCounts) : undefined;
}

function detectPdfColorMode(source: string): DetectedColorModeCode {
  if (hasExplicitRgbColor(source) || hasExplicitCmykColor(source)) {
    return 'colored';
  }

  const hasRgbSpace = /\/DeviceRGB\b|\/CalRGB\b|\/Lab\b/.test(source);
  const hasCmykSpace = /\/DeviceCMYK\b/.test(source);
  const hasGraySpace = /\/DeviceGray\b/.test(source);

  if (hasCmykSpace || (hasRgbSpace && !hasGraySpace)) {
    return 'colored';
  }

  if (hasGraySpace && !hasRgbSpace && !hasCmykSpace) {
    return 'bw';
  }

  return 'unknown';
}

function hasExplicitRgbColor(source: string) {
  const matches = source.matchAll(/(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)\s+rg\b/gi);

  for (const match of matches) {
    const red = Number(match[1]);
    const green = Number(match[2]);
    const blue = Number(match[3]);
    if (!nearlyEqual(red, green) || !nearlyEqual(green, blue)) {
      return true;
    }
  }

  return false;
}

function hasExplicitCmykColor(source: string) {
  const matches = source.matchAll(
    /(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)\s+(\d*\.?\d+)\s+k\b/gi,
  );

  for (const match of matches) {
    const cyan = Number(match[1]);
    const magenta = Number(match[2]);
    const yellow = Number(match[3]);
    if (cyan > 0 || magenta > 0 || yellow > 0) {
      return true;
    }
  }

  return false;
}

async function detectImageColorMode(file: File): Promise<DetectedColorModeCode> {
  return detectImageColorModeFromBlob(file);
}

async function detectImageColorModeFromBlob(blob: Blob): Promise<DetectedColorModeCode> {
  const bitmap = await createImageBitmap(blob);

  try {
    const maxDimension = 160;
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      return 'unknown';
    }

    context.drawImage(bitmap, 0, 0, width, height);

    const { data } = context.getImageData(0, 0, width, height);
    const pixelStride = 16;
    let coloredSamples = 0;
    let visibleSamples = 0;

    for (let index = 0; index < data.length; index += pixelStride) {
      const alpha = data[index + 3];
      if (alpha < 16) {
        continue;
      }

      visibleSamples += 1;

      const red = data[index];
      const green = data[index + 1];
      const blue = data[index + 2];
      const maxChannel = Math.max(red, green, blue);
      const minChannel = Math.min(red, green, blue);

      if (maxChannel - minChannel > 12) {
        coloredSamples += 1;
        if (coloredSamples >= 8) {
          return 'colored';
        }
      }
    }

    if (visibleSamples === 0) {
      return 'unknown';
    }

    return coloredSamples > 0 ? 'colored' : 'bw';
  } finally {
    bitmap.close();
  }
}

async function readZipTextEntry(file: File, targetPath: string) {
  const entries = await readZipEntries(file);
  return readZipTextEntryFromEntries(entries, targetPath);
}

async function readZipTextEntryFromEntries(entries: ZipEntries, targetPath: string) {
  const entry = entries.get(targetPath.toLowerCase());

  if (!entry) {
    return undefined;
  }

  const compressedBytes = entry.data;

  if (entry.compressionMethod === 0) {
    return UTF8_DECODER.decode(compressedBytes);
  }

  if (entry.compressionMethod !== 8 || typeof DecompressionStream === 'undefined') {
    return undefined;
  }

  const stream = new Blob([compressedBytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const arrayBuffer = await new Response(stream).arrayBuffer();
  return UTF8_DECODER.decode(arrayBuffer);
}

async function readZipBlobEntryFromEntries(entries: ZipEntries, targetPath: string) {
  const entry = entries.get(targetPath.toLowerCase());
  if (!entry) {
    return undefined;
  }

  if (entry.compressionMethod === 0) {
    return new Blob([entry.data]);
  }

  if (entry.compressionMethod !== 8 || typeof DecompressionStream === 'undefined') {
    return undefined;
  }

  const stream = new Blob([entry.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).blob();
}

async function readZipEntries(file: File): Promise<ZipEntries> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const centralDirectoryOffset = findCentralDirectoryOffset(view);
  const entryCount = view.getUint16(centralDirectoryOffset + 10, true);
  let offset = view.getUint32(centralDirectoryOffset + 16, true);
  const entries: ZipEntries = new Map();

  for (let index = 0; index < entryCount; index += 1) {
    if (view.getUint32(offset, true) !== 0x02014b50) {
      break;
    }

    const compressionMethod = view.getUint16(offset + 10, true);
    const compressedSize = view.getUint32(offset + 20, true);
    const fileNameLength = view.getUint16(offset + 28, true);
    const extraFieldLength = view.getUint16(offset + 30, true);
    const fileCommentLength = view.getUint16(offset + 32, true);
    const localHeaderOffset = view.getUint32(offset + 42, true);
    const fileNameStart = offset + 46;
    const fileNameEnd = fileNameStart + fileNameLength;
    const fileName = UTF8_DECODER.decode(bytes.slice(fileNameStart, fileNameEnd)).toLowerCase();

    const localFileNameLength = view.getUint16(localHeaderOffset + 26, true);
    const localExtraFieldLength = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localFileNameLength + localExtraFieldLength;
    const dataEnd = dataStart + compressedSize;

    entries.set(fileName, {
      compressionMethod,
      data: bytes.slice(dataStart, dataEnd),
    });

    offset += 46 + fileNameLength + extraFieldLength + fileCommentLength;
  }

  return entries;
}

function findCentralDirectoryOffset(view: DataView) {
  const minimumOffset = Math.max(0, view.byteLength - 65557);

  for (let offset = view.byteLength - 22; offset >= minimumOffset; offset -= 1) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      return offset;
    }
  }

  throw new Error('Unable to locate ZIP central directory.');
}

function extractCount(source: string | undefined, matcher: RegExp) {
  if (!source) {
    return undefined;
  }

  const match = source.match(matcher);
  const value = Number(match?.[1]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function deriveDocxPageCount(source?: string) {
  if (!source) {
    return undefined;
  }

  const renderedBreaks = countMatches(source, /<w:lastRenderedPageBreak\b/gi);
  if (renderedBreaks > 0) {
    return renderedBreaks + 1;
  }

  const manualBreaks =
    countMatches(source, /<w:br\b[^>]*w:type="page"[^>]*\/?>/gi) +
    countMatches(source, /<w:pageBreakBefore\b/gi);

  return manualBreaks > 0 ? manualBreaks + 1 : undefined;
}

function estimateDocxPageCount(appXml?: string, documentXml?: string) {
  const metadataPageCount = extractCount(appXml, /<Pages>(\d+)<\/Pages>/i);
  if (typeof metadataPageCount === 'number') {
    return metadataPageCount;
  }

  const derivedPageCount = deriveDocxPageCount(documentXml);
  if (typeof derivedPageCount === 'number') {
    return derivedPageCount;
  }

  const lines = extractCount(appXml, /<Lines>(\d+)<\/Lines>/i);
  const words = extractCount(appXml, /<Words>(\d+)<\/Words>/i);
  const paragraphs = extractCount(appXml, /<Paragraphs>(\d+)<\/Paragraphs>/i);
  const source = documentXml ?? '';
  const tableCount = countMatches(source, /<w:tbl\b/gi);
  const drawingCount = countMatches(source, /<(?:w:drawing|w:pict)\b/gi);
  const paragraphTags = countMatches(source, /<w:p\b/gi);

  if (typeof lines === 'number') {
    return Math.max(1, Math.ceil((lines + tableCount * 8 + drawingCount * 14) / 44));
  }

  if (typeof words === 'number') {
    return Math.max(1, Math.ceil((words + tableCount * 140 + drawingCount * 220) / 520));
  }

  if (typeof paragraphs === 'number') {
    return Math.max(1, Math.ceil((paragraphs + tableCount * 6 + drawingCount * 10) / 28));
  }

  if (paragraphTags > 0) {
    return Math.max(1, Math.ceil((paragraphTags + tableCount * 6 + drawingCount * 10) / 30));
  }

  return 1;
}

async function detectDocxColorMode(entries: ZipEntries, documentXml?: string): Promise<DetectedColorModeCode> {
  const source = documentXml ?? '';

  if (!source) {
    return 'unknown';
  }

  const hasAmbiguousTextColor = hasNonBlackHexColor(source) || hasDocxNamedHighlight(source);

  const mediaPaths = [...entries.keys()].filter((path) => path.startsWith('word/media/'));
  if (mediaPaths.length === 0) {
    return hasAmbiguousTextColor || hasUnresolvedDocxVisuals(source) ? 'unknown' : 'bw';
  }

  let hasUnknownMedia = false;

  for (const mediaPath of mediaPaths) {
    const extension = getFileExtension(mediaPath);
    if (!OFFICE_IMAGE_EXTENSIONS.has(extension)) {
      hasUnknownMedia = true;
      continue;
    }

    const blob = await readZipBlobEntryFromEntries(entries, mediaPath);
    if (!blob) {
      hasUnknownMedia = true;
      continue;
    }

    const imageColorMode = await detectImageColorModeFromBlob(blob).catch(() => 'unknown');
    if (imageColorMode === 'colored') {
      return 'colored';
    }

    if (imageColorMode === 'unknown') {
      hasUnknownMedia = true;
    }
  }

  if (hasUnknownMedia || hasAmbiguousTextColor || hasUnresolvedDocxVisuals(source)) {
    return 'unknown';
  }

  return 'bw';
}

function hasNonBlackHexColor(source: string) {
  const hexColors = source.matchAll(
    /<(?:w:color|w:shd|a:srgbClr)\b[^>]*(?:w:val|w:fill|val)="([0-9a-f]{6})"/gi,
  );

  for (const match of hexColors) {
    const value = match[1].toUpperCase();
    if (!['000000', 'FFFFFF', 'AUTO'].includes(value)) {
      return true;
    }
  }

  return false;
}

function hasDocxNamedHighlight(source: string) {
  const highlights = source.matchAll(/<w:highlight\b[^>]*w:val="([^"]+)"/gi);

  for (const match of highlights) {
    const value = match[1].toLowerCase();
    if (!['auto', 'black', 'white'].includes(value)) {
      return true;
    }
  }

  return false;
}

function hasUnresolvedDocxVisuals(source: string) {
  return /<(?:w:drawing|w:pict|v:shape|c:chart)\b/i.test(source);
}

function countMatches(source: string, matcher: RegExp) {
  return [...source.matchAll(matcher)].length;
}

function getFileExtension(fileName: string) {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts.at(-1) ?? '' : '';
}

function isImageFile(file: File) {
  return file.type.startsWith('image/') || COMMON_IMAGE_EXTENSIONS.has(getFileExtension(file.name));
}

function isPdfFile(file: File) {
  return file.type === 'application/pdf' || getFileExtension(file.name) === 'pdf';
}

function nearlyEqual(left: number, right: number) {
  return Math.abs(left - right) <= 0.001;
}
