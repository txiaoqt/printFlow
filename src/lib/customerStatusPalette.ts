import { PaymentStatus } from '../types';

function normalizeLabel(value: string | undefined | null) {
  return String(value ?? '').trim().toLowerCase();
}

function getOrderStatusTone(status: string | undefined | null) {
  switch (normalizeLabel(status)) {
    case 'pending payment':
      return 'amber';
    case 'pending verification':
    case 'under review':
      return 'blue';
    case 'printing':
      return 'indigo';
    case 'ready for pickup':
      return 'purple';
    case 'completed':
      return 'emerald';
    case 'cancelled':
      return 'slate';
    default:
      return 'blue';
  }
}

export function getCustomerOrderStatusBadgeClasses(status: string | undefined | null) {
  switch (getOrderStatusTone(status)) {
    case 'amber':
      return 'border border-amber-200 bg-amber-50 text-amber-700';
    case 'blue':
      return 'border border-blue-200 bg-blue-50 text-blue-700';
    case 'indigo':
      return 'border border-indigo-200 bg-indigo-50 text-indigo-700';
    case 'purple':
      return 'border border-purple-200 bg-purple-50 text-purple-700';
    case 'emerald':
      return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'slate':
    default:
      return 'border border-slate-200 bg-slate-100 text-slate-600';
  }
}

export function getCustomerOrderStatusTextClasses(status: string | undefined | null) {
  switch (getOrderStatusTone(status)) {
    case 'amber':
      return 'text-amber-700';
    case 'blue':
      return 'text-blue-700';
    case 'indigo':
      return 'text-indigo-700';
    case 'purple':
      return 'text-purple-700';
    case 'emerald':
      return 'text-emerald-700';
    case 'slate':
    default:
      return 'text-slate-600';
  }
}

export function getCustomerOrderStatusAccentClasses(status: string | undefined | null) {
  switch (getOrderStatusTone(status)) {
    case 'amber':
      return {
        bar: 'bg-amber-500',
        dot: 'border-amber-200 bg-amber-500',
        soft: 'bg-amber-50',
      };
    case 'blue':
      return {
        bar: 'bg-blue-500',
        dot: 'border-blue-200 bg-blue-500',
        soft: 'bg-blue-50',
      };
    case 'indigo':
      return {
        bar: 'bg-indigo-500',
        dot: 'border-indigo-200 bg-indigo-500',
        soft: 'bg-indigo-50',
      };
    case 'purple':
      return {
        bar: 'bg-purple-500',
        dot: 'border-purple-200 bg-purple-500',
        soft: 'bg-purple-50',
      };
    case 'emerald':
      return {
        bar: 'bg-emerald-500',
        dot: 'border-emerald-200 bg-emerald-500',
        soft: 'bg-emerald-50',
      };
    case 'slate':
    default:
      return {
        bar: 'bg-slate-400',
        dot: 'border-slate-200 bg-slate-500',
        soft: 'bg-slate-50',
      };
  }
}

export function getPaymentStatusToneClasses(status: PaymentStatus | string | undefined | null) {
  const normalized = normalizeLabel(status);

  switch (normalized) {
    case PaymentStatus.PAID.toLowerCase():
      return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
    case PaymentStatus.UNPAID.toLowerCase():
      return 'border border-rose-200 bg-rose-50 text-rose-700';
    case PaymentStatus.REJECTED.toLowerCase():
      return 'border border-orange-200 bg-orange-50 text-orange-700';
    case PaymentStatus.PENDING_VERIFICATION.toLowerCase():
      return 'border border-blue-200 bg-blue-50 text-blue-700';
    default:
      return 'border border-slate-200 bg-slate-100 text-slate-600';
  }
}

export function getPaymentStatusSolidClasses(status: PaymentStatus | string | undefined | null) {
  const normalized = normalizeLabel(status);

  switch (normalized) {
    case PaymentStatus.PAID.toLowerCase():
      return 'bg-emerald-50 text-emerald-700';
    case PaymentStatus.UNPAID.toLowerCase():
      return 'bg-rose-50 text-rose-700';
    case PaymentStatus.REJECTED.toLowerCase():
      return 'bg-orange-50 text-orange-700';
    case PaymentStatus.PENDING_VERIFICATION.toLowerCase():
      return 'bg-blue-50 text-blue-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}
