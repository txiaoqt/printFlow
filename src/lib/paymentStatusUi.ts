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
      return 'border border-[#ccebd8] bg-[#e9f8ef] text-[#18794e]';
    case PaymentStatus.REJECTED:
      return 'border border-[#fed7aa] bg-[#fff2e2] text-[#c26d12]';
    case PaymentStatus.PENDING_VERIFICATION:
      return 'border border-[#cfe1ff] bg-[#edf4ff] text-[#356af6]';
    case PaymentStatus.UNPAID:
    default:
      return 'border border-[#f7c1cf] bg-[#fff1f4] text-[#be123c]';
  }
}

export function getPaymentStatusSelectedClasses(status: PaymentStatus | string | undefined | null) {
  switch (normalizePaymentStatus(status)) {
    case PaymentStatus.PAID:
      return 'border-[#ccebd8] bg-[#e9f8ef] text-[#18794e]';
    case PaymentStatus.REJECTED:
      return 'border-[#fed7aa] bg-[#fff2e2] text-[#c26d12]';
    case PaymentStatus.PENDING_VERIFICATION:
      return 'border-[#cfe1ff] bg-[#edf4ff] text-[#356af6]';
    case PaymentStatus.UNPAID:
    default:
      return 'border-[#f7c1cf] bg-[#fff1f4] text-[#be123c]';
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
