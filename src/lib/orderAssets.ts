import type { SupabaseClient } from '@supabase/supabase-js';
import { SubmissionFileEntry } from '../types';

export const ORDER_SUBMISSIONS_BUCKET = 'printflow-order-files';
export const PAYMENT_PROOFS_BUCKET = 'printflow-payment-proofs';
const BROWSER_PREVIEWABLE_EXTENSIONS = ['gif', 'jpeg', 'jpg', 'pdf', 'png', 'svg', 'txt', 'webp'];
const OFFICE_PREVIEWABLE_EXTENSIONS = ['doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx'];

export function isHttpUrl(value: string | undefined | null) {
  return Boolean(value && /^https?:\/\//i.test(value));
}

export function getAssetExtension(name: string) {
  const normalized = name.trim().toLowerCase();
  const parts = normalized.split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function isPreviewableAsset(asset: SubmissionFileEntry | undefined) {
  return isBrowserPreviewableAsset(asset) || isOfficePreviewableAsset(asset);
}

export function isBrowserPreviewableAsset(asset: SubmissionFileEntry | undefined) {
  if (!asset) {
    return false;
  }

  if (asset.type?.startsWith('image/')) {
    return true;
  }

  const extension = getAssetExtension(asset.name || asset.path || asset.url || '');
  return BROWSER_PREVIEWABLE_EXTENSIONS.includes(extension);
}

export function isOfficePreviewableAsset(asset: SubmissionFileEntry | undefined) {
  if (!asset) {
    return false;
  }

  const extension = getAssetExtension(asset.name || asset.path || asset.url || '');
  return OFFICE_PREVIEWABLE_EXTENSIONS.includes(extension);
}

export function isDirectlyPrintableAsset(asset: SubmissionFileEntry | undefined) {
  return isBrowserPreviewableAsset(asset);
}

export function buildAssetPreviewUrl(
  asset: SubmissionFileEntry | undefined,
  resolvedUrl: string | null | undefined,
) {
  if (!asset || !resolvedUrl) {
    return resolvedUrl ?? '';
  }

  if (isOfficePreviewableAsset(asset)) {
    return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(resolvedUrl)}`;
  }

  return resolvedUrl;
}

export function createPaymentProofAsset(value: string | undefined | null): SubmissionFileEntry | undefined {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim();
  if (!normalized) {
    return undefined;
  }

  if (isHttpUrl(normalized)) {
    return {
      name: decodeURIComponent(normalized.split('/').pop() || 'Payment proof'),
      path: normalized,
      url: normalized,
    };
  }

  if (!normalized.includes('/')) {
    return {
      name: normalized,
    };
  }

  return {
    bucket: PAYMENT_PROOFS_BUCKET,
    name: decodeURIComponent(normalized.split('/').pop() || 'Payment proof'),
    path: normalized,
  };
}

export function parseStoredSubmissionFiles(value: unknown, fallbackLabel?: string | null) {
  if (Array.isArray(value)) {
    const normalized = value
      .map((entry) => normalizeStoredAsset(entry))
      .filter((entry): entry is SubmissionFileEntry => Boolean(entry?.name));

    if (normalized.length > 0) {
      return normalized;
    }
  }

  if (typeof fallbackLabel === 'string' && fallbackLabel.trim()) {
    return [{ name: fallbackLabel.trim() }];
  }

  return [] as SubmissionFileEntry[];
}

export function summarizeStoredFiles(files: SubmissionFileEntry[], fallbackLabel?: string | null) {
  if (files.length === 0) {
    return typeof fallbackLabel === 'string' && fallbackLabel.trim() ? fallbackLabel.trim() : undefined;
  }

  if (files.length === 1) {
    return files[0].name;
  }

  return `${files[0].name} + ${files.length - 1} more file${files.length > 2 ? 's' : ''}`;
}

export async function resolveStoredAssetUrl(
  supabase: SupabaseClient,
  asset: SubmissionFileEntry | undefined,
) {
  if (!asset) {
    return null;
  }

  if (asset.url) {
    return asset.url;
  }

  if (asset.path && isHttpUrl(asset.path)) {
    return asset.path;
  }

  if (!asset.bucket || !asset.path) {
    return null;
  }

  const { data, error } = await supabase.storage.from(asset.bucket).createSignedUrl(asset.path, 60 * 60);
  if (error) {
    throw error;
  }

  return data.signedUrl;
}

export async function uploadOrderAssets(
  supabase: SupabaseClient,
  files: File[],
  options: { kind: 'payment_proof' | 'submission'; scope: string },
) {
  const uploadedAssets: SubmissionFileEntry[] = [];

  for (const file of files) {
    const path = buildAssetPath(file.name, options.scope, options.kind);
    const { error } = await supabase.storage.from(resolveBucket(options.kind)).upload(path, file, {
      cacheControl: '3600',
      contentType: file.type || undefined,
      upsert: false,
    });

    if (error) {
      throw new Error(
        `Unable to upload ${file.name}. Run the latest Supabase schema, then try again.`,
      );
    }

    uploadedAssets.push({
      bucket: resolveBucket(options.kind),
      lastModified: file.lastModified,
      name: file.name,
      path,
      size: file.size,
      type: file.type || undefined,
    });
  }

  return uploadedAssets;
}

function buildAssetPath(fileName: string, scope: string, kind: 'payment_proof' | 'submission') {
  const safeScope = sanitizeSegment(scope);
  const safeFileName = sanitizeFileName(fileName);
  const randomId = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${kind}/${safeScope}/${randomId}/${safeFileName}`;
}

function resolveBucket(kind: 'payment_proof' | 'submission') {
  return kind === 'payment_proof' ? PAYMENT_PROOFS_BUCKET : ORDER_SUBMISSIONS_BUCKET;
}

function normalizeStoredAsset(entry: unknown): SubmissionFileEntry | null {
  if (typeof entry === 'string') {
    const trimmed = entry.trim();
    return trimmed ? { name: trimmed } : null;
  }

  if (!entry || typeof entry !== 'object') {
    return null;
  }

  const record = entry as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (!name) {
    return null;
  }

  return {
    bucket: typeof record.bucket === 'string' ? record.bucket : undefined,
    lastModified: typeof record.lastModified === 'number' ? record.lastModified : undefined,
    name,
    path: typeof record.path === 'string' ? record.path : undefined,
    size: typeof record.size === 'number' ? record.size : undefined,
    type: typeof record.type === 'string' ? record.type : undefined,
    url: typeof record.url === 'string' ? record.url : undefined,
  };
}

function sanitizeFileName(value: string) {
  const normalized = value.replace(/[^\w.\-() ]+/g, '_').trim();
  return normalized || 'document';
}

function sanitizeSegment(value: string) {
  const normalized = value.replace(/[^\w\-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return normalized || 'anonymous';
}
