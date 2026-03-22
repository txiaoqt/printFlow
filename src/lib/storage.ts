import { GuestReferenceEntry } from '../types';

const STORAGE_KEYS = {
  guestDeviceId: 'printflow.guest.device-id',
  guestReferences: 'printflow.guest.references',
} as const;

export function getGuestDeviceId() {
  const existing = readStorage<string>(STORAGE_KEYS.guestDeviceId, '');
  if (existing) {
    return existing;
  }

  const nextValue =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `guest-${Date.now()}`;
  writeStorage(STORAGE_KEYS.guestDeviceId, nextValue);
  return nextValue;
}

export function getStoredGuestReferences() {
  return readStorage<GuestReferenceEntry[]>(STORAGE_KEYS.guestReferences, []);
}

export function saveGuestReference(entry: GuestReferenceEntry) {
  const current = getStoredGuestReferences().filter(
    (reference) => reference.referenceNumber !== entry.referenceNumber,
  );
  const next = [entry, ...current].slice(0, 12);
  writeStorage(STORAGE_KEYS.guestReferences, next);
  return next;
}

export function removeGuestReference(referenceNumber: string) {
  const next = getStoredGuestReferences().filter(
    (reference) => reference.referenceNumber !== referenceNumber,
  );
  writeStorage(STORAGE_KEYS.guestReferences, next);
  return next;
}

function readStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T) {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.setItem(key, JSON.stringify(value));
}
