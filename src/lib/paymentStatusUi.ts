import { PaymentStatus } from '../types';

const PAYMENT_STATUS_CODES: Record<string, PaymentStatus> = {
  paid: PaymentStatus.PAID,
  pending_verification: PaymentStatus.PENDING_VERIFICATION,
  rejected: PaymentStatus.REJECTED,
  unpaid: PaymentStatus.UNPAID,
};

export function normalizePaymentStatus(status: PaymentStatus | string | undefined | null) {
  if (!status) {
    return PaymentStatus.UNPAID;
  }

  if (Object.values(PaymentStatus).includes(status as PaymentStatus)) {
    return status as PaymentStatus;
  }

  const normalizedKey = String(status).trim().toLowerCase().replace(/\s+/g, '_');
  return PAYMENT_STATUS_CODES[normalizedKey] ?? PaymentStatus.UNPAID;
}

export function getPaymentStatusBadgeClasses(status: PaymentStatus | string | undefined | null) {
  switch (normalizePaymentStatus(status)) {
    case PaymentStatus.PAID:
      return 'bg-emerald-50 text-emerald-700';
    case PaymentStatus.REJECTED:
      return 'bg-rose-50 text-rose-700';
    case PaymentStatus.PENDING_VERIFICATION:
      return 'bg-indigo-50 text-indigo-700';
    case PaymentStatus.UNPAID:
    default:
      return 'bg-amber-50 text-amber-700';
  }
}

export function getPaymentStatusSelectedClasses(status: PaymentStatus | string | undefined | null) {
  switch (normalizePaymentStatus(status)) {
    case PaymentStatus.PAID:
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case PaymentStatus.REJECTED:
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case PaymentStatus.PENDING_VERIFICATION:
      return 'border-indigo-200 bg-indigo-50 text-indigo-700';
    case PaymentStatus.UNPAID:
    default:
      return 'border-amber-200 bg-amber-50 text-amber-700';
  }
}

export function getPaymentStatusLabel(
  status: PaymentStatus | string | undefined | null,
  options?: { audience?: 'admin' | 'customer' },
) {
  const normalizedStatus = normalizePaymentStatus(status);

  if (options?.audience === 'customer' && normalizedStatus === PaymentStatus.PENDING_VERIFICATION) {
    return 'Verifying Payment';
  }

  return normalizedStatus;
}
