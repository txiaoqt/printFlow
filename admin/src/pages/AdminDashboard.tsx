import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock3,
  CreditCard,
  Download,
  Eye,
  ExternalLink,
  FileImage,
  FileText,
  History,
  Layers3,
  Maximize2,
  LogOut,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '@shared/components/BrandMark';
import { APP_NAME } from '@shared/constants';
import { useApp } from '../store';
import {
  buildAssetPreviewUrl,
  getAssetExtension,
  isDirectlyPrintableAsset,
  isPreviewableAsset,
  resolveStoredAssetUrl,
} from '@shared/lib/orderAssets';
import {
  getPaymentStatusLabel,
} from '@shared/lib/paymentStatusUi';
import { getAdminOrderStatus } from '@shared/lib/orderStatusUi';
import { isSupabaseConfigured, supabase } from '@shared/lib/supabase';
import {
  CatalogOption,
  CustomerRecord,
  Order,
  OrderStatus,
  OptionPricing,
  PaymentMethodOption,
  PaymentRecord,
  PaymentStatus,
  SubmissionFileEntry,
  SubmissionType,
  AdminAuditLog,
} from '@shared/types';
import { cn, formatCurrency } from '@shared/utils';
import { buildAuditTrailEntry, type AuditTrailEntry } from '../lib/auditTrail';

type AdminTab = 'orders' | 'queue' | 'payments' | 'customers' | 'settings' | 'audit';

type PaymentMethodForm = {
  code: string;
  label: string;
  instructions: string;
  accountName: string;
  accountNumber: string;
  qrPayload: string;
  details: Record<string, unknown>;
};

type OptionForm = {
  groupCode: CatalogOption['groupCode'];
  code: string;
  label: string;
  description: string;
  flatPrice: string;
  perCopyPrice: string;
  perPagePrice: string;
  multiplier: string;
  priceRangeMin: string;
  priceRangeMax: string;
  shortRate: string;
  a4Rate: string;
  letterRate: string;
  longRate: string;
  legalRate: string;
  a3Rate: string;
  metadata: Record<string, unknown>;
};

type AdminUiState = {
  activeTab: AdminTab;
  customerSearch: string;
  optionGroupFilter: CatalogOption['groupCode'];
  orderFilter: string;
  orderSearch: string;
  paymentFilter: string;
  paymentSearch: string;
  selectedOrderId: string;
};

type DashboardMetric = {
  icon: React.ElementType;
  label: string;
  tone: 'amber' | 'blue' | 'green' | 'indigo' | 'orange' | 'purple' | 'slate';
  value: number | string;
};

type TabMeta = {
  description: string;
  title: string;
};

const tabs: Array<{ id: AdminTab; icon: React.ElementType; label: string }> = [
  { id: 'orders', icon: ShoppingBag, label: 'Orders' },
  { id: 'queue', icon: SlidersHorizontal, label: 'Job Batch' },
  { id: 'payments', icon: CreditCard, label: 'Payments' },
  { id: 'customers', icon: Users, label: 'Customers' },
  { id: 'settings', icon: Settings, label: 'Settings' },
  { id: 'audit', icon: History, label: 'Audit Trail' },
];

const tabMeta: Record<AdminTab, TabMeta> = {
  audit: {
    description: 'Review admin changes and open the full before-and-after details.',
    title: 'Audit Trail',
  },
  customers: {
    description: 'Manage customer access, contact details, and recent account activity.',
    title: 'Customers',
  },
  orders: {
    description: 'Review and manage incoming print jobs.',
    title: 'Orders Desk',
  },
  payments: {
    description: 'Verify proofs, payment states, and related order activity.',
    title: 'Payments',
  },
  queue: {
    description: 'Batch paid jobs by paper size so the team can print faster.',
    title: 'Job Batch',
  },
  settings: {
    description: 'Update payment methods and print catalog options in one place.',
    title: 'Settings',
  },
};

const tabGroups: Array<{ label: string; tabs: typeof tabs }> = [
  {
    label: 'Operations',
    tabs: tabs.filter((tab) => tab.id === 'orders' || tab.id === 'queue' || tab.id === 'payments'),
  },
  {
    label: 'Management',
    tabs: tabs.filter(
      (tab) => tab.id === 'customers' || tab.id === 'settings' || tab.id === 'audit',
    ),
  },
];

const orderFilterStatuses = [
  OrderStatus.PENDING_PAYMENT,
  OrderStatus.PENDING_VERIFICATION,
  OrderStatus.PRINTING,
  OrderStatus.READY_FOR_PICKUP,
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
];

const paymentStatuses = [
  PaymentStatus.UNPAID,
  PaymentStatus.PENDING_VERIFICATION,
  PaymentStatus.PAID,
  PaymentStatus.REJECTED,
];

const optionGroups: Array<{ code: CatalogOption['groupCode']; label: string }> = [
  { code: 'paper_size', label: 'Paper Size' },
  { code: 'color_mode', label: 'Color Mode' },
  { code: 'print_side', label: 'Print Side' },
  { code: 'orientation', label: 'Orientation' },
  { code: 'finishing', label: 'Finishing' },
];

const paperSizePricingFields = [
  { code: 'short', formKey: 'shortRate', label: 'Short' },
  { code: 'a4', formKey: 'a4Rate', label: 'A4' },
  { code: 'letter', formKey: 'letterRate', label: 'Letter' },
  { code: 'long', formKey: 'longRate', label: 'Long' },
  { code: 'legal', formKey: 'legalRate', label: 'Legal' },
  { code: 'a3', formKey: 'a3Rate', label: 'A3' },
] as const;

const ADMIN_UI_STORAGE_KEY = 'printflow.admin.ui-state.v1';

const Banner: React.FC<{ text: string; tone: 'amber' | 'green' | 'red' }> = ({ text, tone }) => (
  <div
    className={cn(
      'ui-secondary-copy rounded-2xl px-4 py-3 font-medium',
      tone === 'amber' && 'border border-amber-100 bg-amber-50 text-amber-700',
      tone === 'green' && 'border border-emerald-100 bg-emerald-50 text-emerald-700',
      tone === 'red' && 'border border-red-100 bg-red-50 text-red-600',
    )}
  >
    {text}
  </div>
);

const SearchBox: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}> = ({ onChange, placeholder, value }) => (
  <div className="relative w-full max-w-md">
    <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4"
    />
  </div>
);

const FilterChip: React.FC<{ active: boolean; label: string; onClick: () => void }> = ({
  active,
  label,
  onClick,
}) => (
  <button
    onClick={onClick}
    className={cn(
      'ui-accent-copy whitespace-nowrap rounded-full border px-4 py-2 text-xs font-semibold transition-all',
      active
        ? 'border-transparent bg-[var(--site-primary)] text-white shadow-md shadow-[rgba(53,106,246,0.22)]'
        : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-200 hover:text-[var(--site-primary)]',
    )}
  >
    {label}
  </button>
);

const MetricCard: React.FC<DashboardMetric> = ({ icon: Icon, label, tone, value }) => (
  <div className="admin-metric-card rounded-[1.45rem] p-4 sm:p-5">
    <div className="flex items-center gap-3">
      <div
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-2xl',
          tone === 'indigo' && 'bg-indigo-50 text-indigo-600',
          tone === 'purple' && 'bg-[var(--site-accent-soft)] text-[var(--site-accent)]',
          tone === 'amber' && 'bg-amber-50 text-amber-600',
          tone === 'blue' && 'bg-blue-50 text-blue-600',
          tone === 'green' && 'bg-emerald-50 text-emerald-600',
          tone === 'orange' && 'bg-[#fff0e0] text-[#c2410c]',
          tone === 'slate' && 'bg-slate-100 text-slate-600',
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <p className="ui-accent-kicker text-[11px] uppercase text-slate-400">{label}</p>
        <p className="ui-card-title mt-1 truncate text-slate-950">{value}</p>
      </div>
    </div>
  </div>
);

function getInitials(value?: string) {
  const parts = (value ?? 'SwiftPress Admin')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return 'PA';
  }

  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
}

function getAllowedOrderStatuses(paymentStatus: PaymentStatus) {
  if (paymentStatus === PaymentStatus.UNPAID || paymentStatus === PaymentStatus.REJECTED) {
    return [OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED];
  }

  if (paymentStatus === PaymentStatus.PENDING_VERIFICATION) {
    return [OrderStatus.PENDING_VERIFICATION];
  }

  return [
    OrderStatus.UNDER_REVIEW,
    OrderStatus.PRINTING,
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.COMPLETED,
  ];
}

function getAdminOrderStatusBadgeClasses(status: OrderStatus) {
  switch (status) {
    case OrderStatus.PENDING_PAYMENT:
      return 'bg-amber-50 text-amber-700 ring-1 ring-amber-100';
    case OrderStatus.PENDING_VERIFICATION:
      return 'bg-[var(--site-primary-soft)] text-[var(--site-primary)] ring-1 ring-[rgba(53,106,246,0.16)]';
    case OrderStatus.PRINTING:
      return 'bg-[rgba(53,106,246,0.12)] text-[var(--site-primary-strong)] ring-1 ring-[rgba(53,106,246,0.16)]';
    case OrderStatus.READY_FOR_PICKUP:
      return 'bg-[var(--site-accent-soft)] text-[var(--site-accent)] ring-1 ring-[rgba(124,58,237,0.16)]';
    case OrderStatus.COMPLETED:
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100';
    case OrderStatus.CANCELLED:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
  }
}

function getAdminOrderStatusButtonClasses(status: OrderStatus, active: boolean) {
  const base = 'rounded-xl border px-3 py-2 text-left text-sm font-bold transition';

  if (active) {
    switch (status) {
      case OrderStatus.PENDING_PAYMENT:
        return cn(base, 'border-amber-200 bg-amber-50 text-amber-700');
      case OrderStatus.PENDING_VERIFICATION:
        return cn(base, 'border-[rgba(53,106,246,0.22)] bg-[var(--site-primary-soft)] text-[var(--site-primary)]');
      case OrderStatus.PRINTING:
        return cn(base, 'border-[rgba(53,106,246,0.22)] bg-[rgba(53,106,246,0.12)] text-[var(--site-primary-strong)]');
      case OrderStatus.READY_FOR_PICKUP:
        return cn(base, 'border-[rgba(124,58,237,0.22)] bg-[var(--site-accent-soft)] text-[var(--site-accent)]');
      case OrderStatus.COMPLETED:
        return cn(base, 'border-emerald-200 bg-emerald-50 text-emerald-700');
      case OrderStatus.CANCELLED:
        return cn(base, 'border-slate-200 bg-slate-100 text-slate-700');
      default:
        return cn(base, 'border-slate-200 bg-slate-100 text-slate-700');
    }
  }

  switch (status) {
    case OrderStatus.PENDING_PAYMENT:
      return cn(base, 'border-amber-100 bg-white text-amber-700 hover:border-amber-200 hover:bg-amber-50');
    case OrderStatus.PENDING_VERIFICATION:
      return cn(base, 'border-[rgba(53,106,246,0.14)] bg-white text-[var(--site-primary)] hover:border-[rgba(53,106,246,0.22)] hover:bg-[var(--site-primary-soft)]');
    case OrderStatus.PRINTING:
      return cn(base, 'border-[rgba(53,106,246,0.14)] bg-white text-[var(--site-primary-strong)] hover:border-[rgba(53,106,246,0.22)] hover:bg-[rgba(53,106,246,0.08)]');
    case OrderStatus.READY_FOR_PICKUP:
      return cn(base, 'border-[rgba(124,58,237,0.14)] bg-white text-[var(--site-accent)] hover:border-[rgba(124,58,237,0.22)] hover:bg-[var(--site-accent-soft)]');
    case OrderStatus.COMPLETED:
      return cn(base, 'border-emerald-100 bg-white text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50');
    case OrderStatus.CANCELLED:
      return cn(base, 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50');
    default:
      return cn(base, 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50');
  }
}

function getAdminPaymentStatusBadgeClasses(status: PaymentStatus) {
  switch (status) {
    case PaymentStatus.PAID:
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100';
    case PaymentStatus.REJECTED:
      return 'bg-[#fff0e0] text-[#c2410c] ring-1 ring-[#ffd7b8]';
    case PaymentStatus.PENDING_VERIFICATION:
      return 'bg-[var(--site-primary-soft)] text-[var(--site-primary)] ring-1 ring-[rgba(53,106,246,0.16)]';
    case PaymentStatus.UNPAID:
    default:
      return 'bg-rose-50 text-rose-700 ring-1 ring-rose-100';
  }
}

function getAdminPaymentStatusSelectedClasses(status: PaymentStatus) {
  switch (status) {
    case PaymentStatus.PAID:
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case PaymentStatus.REJECTED:
      return 'border-[#ffd7b8] bg-[#fff0e0] text-[#c2410c]';
    case PaymentStatus.PENDING_VERIFICATION:
      return 'border-[rgba(53,106,246,0.22)] bg-[var(--site-primary-soft)] text-[var(--site-primary)]';
    case PaymentStatus.UNPAID:
    default:
      return 'border-rose-200 bg-rose-50 text-rose-700';
  }
}

function getPlainObject(value: unknown) {
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    return {};
  }

  return value as Record<string, unknown>;
}

function formatNumberInput(value: number | undefined) {
  return typeof value === 'number' ? String(value) : '';
}

function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  if (Number.isNaN(parsed)) {
    throw new Error('Use numbers only for pricing fields.');
  }

  return parsed;
}

function readMetadataNumber(metadata: Record<string, unknown> | undefined, key: string) {
  const value = metadata?.[key];
  return typeof value === 'number' ? value : undefined;
}

function readMetadataPriceRange(metadata: Record<string, unknown> | undefined) {
  const value = metadata?.priceRange;
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    return null;
  }

  const record = value as Record<string, unknown>;
  const min = typeof record.min === 'number' ? record.min : undefined;
  const max = typeof record.max === 'number' ? record.max : undefined;

  if (typeof min === 'number' && typeof max === 'number') {
    return { min, max };
  }

  return null;
}

function readPaperSizePricing(metadata: Record<string, unknown> | undefined) {
  const value = metadata?.paperSizePricing;
  if (!value || Array.isArray(value) || typeof value !== 'object') {
    return {};
  }

  return value as Record<string, unknown>;
}

function getEmptyPaymentMethodForm(): PaymentMethodForm {
  return {
    accountName: '',
    accountNumber: '',
    code: '',
    details: {},
    instructions: '',
    label: '',
    qrPayload: '',
  };
}

function getEmptyOptionForm(groupCode: CatalogOption['groupCode']): OptionForm {
  return {
    a3Rate: '',
    a4Rate: '',
    code: '',
    description: '',
    flatPrice: '',
    groupCode,
    label: '',
    legalRate: '',
    letterRate: '',
    longRate: '',
    metadata: {},
    multiplier: '',
    perCopyPrice: '',
    perPagePrice: '',
    priceRangeMax: '',
    priceRangeMin: '',
    shortRate: '',
  };
}

function buildPaymentMethodForm(method: PaymentMethodOption): PaymentMethodForm {
  return {
    accountName: method.accountName ?? '',
    accountNumber: method.accountNumber ?? '',
    code: method.code,
    details: getPlainObject(method.details),
    instructions: method.instructions ?? '',
    label: method.label,
    qrPayload: method.qrPayload ?? '',
  };
}

function buildOptionForm(option: CatalogOption): OptionForm {
  const metadata = getPlainObject(option.metadata);
  const priceRange = readMetadataPriceRange(metadata);
  const paperSizePricing = readPaperSizePricing(metadata);

  return {
    a3Rate: formatNumberInput(readMetadataNumber(paperSizePricing, 'a3')),
    a4Rate: formatNumberInput(readMetadataNumber(paperSizePricing, 'a4')),
    code: option.code,
    description: option.description ?? '',
    flatPrice: formatNumberInput(option.pricing?.flat),
    groupCode: option.groupCode,
    label: option.label,
    legalRate: formatNumberInput(readMetadataNumber(paperSizePricing, 'legal')),
    letterRate: formatNumberInput(readMetadataNumber(paperSizePricing, 'letter')),
    longRate: formatNumberInput(readMetadataNumber(paperSizePricing, 'long')),
    metadata,
    multiplier: formatNumberInput(option.pricing?.multiplier),
    perCopyPrice: formatNumberInput(option.pricing?.perCopy),
    perPagePrice: formatNumberInput(option.pricing?.perPage),
    priceRangeMax: formatNumberInput(priceRange?.max),
    priceRangeMin: formatNumberInput(priceRange?.min),
    shortRate: formatNumberInput(readMetadataNumber(paperSizePricing, 'short')),
  };
}

function buildOptionPricing(form: OptionForm) {
  const pricing: OptionPricing = {};
  const flat = parseOptionalNumber(form.flatPrice);
  const perCopy = parseOptionalNumber(form.perCopyPrice);
  const perPage = parseOptionalNumber(form.perPagePrice);
  const multiplier = parseOptionalNumber(form.multiplier);

  if (typeof flat === 'number') pricing.flat = flat;
  if (typeof perCopy === 'number') pricing.perCopy = perCopy;
  if (typeof perPage === 'number') pricing.perPage = perPage;
  if (typeof multiplier === 'number') pricing.multiplier = multiplier;

  return pricing;
}

function buildOptionMetadata(form: OptionForm) {
  const metadata = { ...getPlainObject(form.metadata) };
  delete metadata.paperSizePricing;
  delete metadata.priceRange;

  const priceRangeMin = parseOptionalNumber(form.priceRangeMin);
  const priceRangeMax = parseOptionalNumber(form.priceRangeMax);
  if ((priceRangeMin == null) !== (priceRangeMax == null)) {
    throw new Error('Add both the minimum and maximum estimate or leave both blank.');
  }

  if (typeof priceRangeMin === 'number' && typeof priceRangeMax === 'number') {
    metadata.priceRange = {
      min: priceRangeMin,
      max: priceRangeMax,
    };
  }

  const paperSizePricing: Record<string, number> = {};
  for (const field of paperSizePricingFields) {
    const value = parseOptionalNumber(form[field.formKey]);
    if (typeof value === 'number') {
      paperSizePricing[field.code] = value;
    }
  }

  if (Object.keys(paperSizePricing).length > 0) {
    metadata.paperSizePricing = paperSizePricing;
  }

  return metadata;
}

function getInitialAdminUiState(): AdminUiState {
  const fallback: AdminUiState = {
    activeTab: 'orders',
    customerSearch: '',
    optionGroupFilter: 'paper_size',
    orderFilter: 'all',
    orderSearch: '',
    paymentFilter: 'all',
    paymentSearch: '',
    selectedOrderId: '',
  };

  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(ADMIN_UI_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<AdminUiState>;
    const activeTab =
      typeof parsed.activeTab === 'string' &&
      tabs.some((tab) => tab.id === parsed.activeTab)
        ? parsed.activeTab
        : fallback.activeTab;
    const optionGroupFilter =
      typeof parsed.optionGroupFilter === 'string' &&
      optionGroups.some((group) => group.code === parsed.optionGroupFilter)
        ? parsed.optionGroupFilter
        : fallback.optionGroupFilter;

    return {
      activeTab,
      customerSearch:
        typeof parsed.customerSearch === 'string' ? parsed.customerSearch : fallback.customerSearch,
      optionGroupFilter,
      orderFilter:
        typeof parsed.orderFilter === 'string' &&
        (parsed.orderFilter === 'all' || orderFilterStatuses.includes(parsed.orderFilter as OrderStatus))
          ? parsed.orderFilter
          : fallback.orderFilter,
      orderSearch: typeof parsed.orderSearch === 'string' ? parsed.orderSearch : fallback.orderSearch,
      paymentFilter:
        typeof parsed.paymentFilter === 'string' ? parsed.paymentFilter : fallback.paymentFilter,
      paymentSearch:
        typeof parsed.paymentSearch === 'string' ? parsed.paymentSearch : fallback.paymentSearch,
      selectedOrderId:
        typeof parsed.selectedOrderId === 'string'
          ? parsed.selectedOrderId
          : fallback.selectedOrderId,
    };
  } catch {
    return fallback;
  }
}

function formatCode(value: string) {
  return value.replace(/_/g, ' ');
}

function getDocumentIcon(asset: SubmissionFileEntry) {
  if (asset.type?.startsWith('image/')) {
    return FileImage;
  }

  const extension = getAssetExtension(asset.name || asset.path || asset.url || '');
  if (['gif', 'jpeg', 'jpg', 'png', 'svg', 'webp'].includes(extension)) {
    return FileImage;
  }

  return FileText;
}

function isImageDocument(asset: SubmissionFileEntry) {
  if (asset.type?.startsWith('image/')) {
    return true;
  }

  const extension = getAssetExtension(asset.name || asset.path || asset.url || '');
  return ['gif', 'jpeg', 'jpg', 'png', 'svg', 'webp'].includes(extension);
}

function mapPaymentMethodRow(row: any): PaymentMethodOption {
  return {
    accountName: row.account_name ?? undefined,
    accountNumber: row.account_number ?? undefined,
    code: row.code,
    details: row.details ?? undefined,
    id: row.id,
    instructions: row.instructions ?? undefined,
    isActive: Boolean(row.is_active),
    isDefault: Boolean(row.is_default),
    isOnline: Boolean(row.is_online),
    label: row.label,
    qrPayload: row.qr_payload ?? undefined,
    sortOrder: row.sort_order ?? 0,
  };
}

function mapCatalogOptionRow(row: any): CatalogOption {
  return {
    code: row.code,
    description: row.description ?? undefined,
    groupCode: row.group_code,
    id: row.id,
    isActive: Boolean(row.is_active),
    isDefault: Boolean(row.is_default),
    label: row.label,
    metadata: row.metadata ?? undefined,
    pricing: row.pricing ?? undefined,
    sortOrder: row.sort_order ?? 0,
  };
}

type OrderDocumentRecord = {
  asset: SubmissionFileEntry;
  description: string;
  id: string;
  kind: 'payment_proof' | 'submission' | 'submission_link';
  label: string;
};

function orderMatchesCustomer(order: Order, customer: CustomerRecord) {
  if (order.profileId && order.profileId === customer.id) {
    return true;
  }

  const normalizedEmail = customer.email.trim().toLowerCase();
  if (normalizedEmail && (order.customerEmail ?? '').trim().toLowerCase() === normalizedEmail) {
    return true;
  }

  const normalizedName = customer.name.trim().toLowerCase();
  return normalizedName ? order.customerName.trim().toLowerCase() === normalizedName : false;
}

export const AdminDashboard = () => {
  const { appMode, orders, refreshOrders, signOut, updateOrder, user } = useApp();
  const navigate = useNavigate();
  const initialUiState = useMemo(() => getInitialAdminUiState(), []);
  const [activeTab, setActiveTab] = useState<AdminTab>(initialUiState.activeTab);
  const [selectedOrderId, setSelectedOrderId] = useState(initialUiState.selectedOrderId);
  const [orderNotes, setOrderNotes] = useState('');
  const [orderSearch, setOrderSearch] = useState(initialUiState.orderSearch);
  const [orderFilter, setOrderFilter] = useState(initialUiState.orderFilter);
  const [customerSearch, setCustomerSearch] = useState(initialUiState.customerSearch);
  const [paymentSearch, setPaymentSearch] = useState(initialUiState.paymentSearch);
  const [paymentFilter, setPaymentFilter] = useState(initialUiState.paymentFilter);
  const [optionGroupFilter, setOptionGroupFilter] =
    useState<CatalogOption['groupCode']>(initialUiState.optionGroupFilter);
  const [selectedAuditLogId, setSelectedAuditLogId] = useState('');
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [printOptions, setPrintOptions] = useState<CatalogOption[]>([]);

  const [paymentMethodForm, setPaymentMethodForm] = useState<PaymentMethodForm>(
    getEmptyPaymentMethodForm(),
  );
  const [optionForm, setOptionForm] = useState<OptionForm>(
    getEmptyOptionForm(initialUiState.optionGroupFilter),
  );
  const [editingPaymentMethodId, setEditingPaymentMethodId] = useState('');
  const [editingOptionId, setEditingOptionId] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [assetPreviewUrl, setAssetPreviewUrl] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [isResolvingDocument, setIsResolvingDocument] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [isPreviewExpanded, setIsPreviewExpanded] = useState(false);
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
  const [previewDocumentId, setPreviewDocumentId] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isCustomerOrdersModalOpen, setIsCustomerOrdersModalOpen] = useState(false);

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );
  const selectedCustomer = useMemo(
    () => customers.find((customer) => customer.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );
  const customerPaidSalesById = useMemo(() => {
    const totals = new Map<string, number>();

    for (const customer of customers) {
      const total = orders.reduce((sum, order) => {
        if (!orderMatchesCustomer(order, customer) || order.paymentStatus !== PaymentStatus.PAID) {
          return sum;
        }

        return sum + order.estimatedTotal;
      }, 0);

      totals.set(customer.id, total);
    }

    return totals;
  }, [customers, orders]);
  const selectedCustomerOrders = useMemo(() => {
    if (!selectedCustomer) {
      return [];
    }

    return orders
      .filter((order) => orderMatchesCustomer(order, selectedCustomer))
      .sort(
        (left, right) =>
          new Date(right.updatedAt || right.submittedAt).getTime() -
          new Date(left.updatedAt || left.submittedAt).getTime(),
      );
  }, [orders, selectedCustomer]);

  const activeTabMeta = tabMeta[activeTab];

  useEffect(() => {
    if (selectedOrder) {
      setOrderNotes(selectedOrder.adminNotes ?? '');
    }
  }, [selectedOrder]);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setFeedback('');
    }, 2000);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [feedback]);

  useEffect(() => {
    if (
      typeof document === 'undefined' ||
      (!isOrderModalOpen && !isPreviewExpanded && !isAuditModalOpen && !isCustomerOrdersModalOpen)
    ) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isAuditModalOpen, isCustomerOrdersModalOpen, isOrderModalOpen, isPreviewExpanded]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const nextState: AdminUiState = {
      activeTab,
      customerSearch,
      optionGroupFilter,
      orderFilter,
      orderSearch,
      paymentFilter,
      paymentSearch,
      selectedOrderId,
    };

    window.localStorage.setItem(ADMIN_UI_STORAGE_KEY, JSON.stringify(nextState));
  }, [
    activeTab,
    customerSearch,
    optionGroupFilter,
    orderFilter,
    orderSearch,
    paymentFilter,
    paymentSearch,
    selectedOrderId,
  ]);

  useEffect(() => {
    if (selectedAuditLogId && !auditLogs.some((log) => log.id === selectedAuditLogId)) {
      setSelectedAuditLogId('');
      setIsAuditModalOpen(false);
    }
  }, [auditLogs, selectedAuditLogId]);

  useEffect(() => {
    if (appMode === 'supabase') {
      void loadAdminData();
    }
  }, [appMode]);

  async function loadAdminData() {
    if (!supabase || !isSupabaseConfigured) return;
    setIsLoading(true);
    setError('');
    try {
      const [customerRows, paymentRows, paymentMethodRows, optionRows, auditRows] =
        await Promise.all([
          supabase.from('admin_customer_overview').select('*').order('last_order_at', { ascending: false }),
          supabase.from('admin_payment_overview').select('*').order('created_at', { ascending: false }),
          supabase.from('payment_methods').select('*').order('sort_order', { ascending: true }),
          supabase.from('print_option_values').select('*').order('sort_order', { ascending: true }),
          supabase.from('admin_audit_overview').select('*').order('created_at', { ascending: false }).limit(24),
        ]);

      await refreshOrders();

      if (
        customerRows.error ||
        paymentRows.error ||
        paymentMethodRows.error ||
        optionRows.error ||
        auditRows.error
      ) {
        throw new Error(
          customerRows.error?.message ||
            paymentRows.error?.message ||
            paymentMethodRows.error?.message ||
            optionRows.error?.message ||
            auditRows.error?.message ||
            'Unable to load admin data.',
        );
      }

      setCustomers(
        (customerRows.data ?? []).map((row: any) => ({
          activeOrders: Number(row.active_orders ?? 0),
          contact: row.contact_number ?? '',
          email: row.email ?? '',
          id: row.id,
          isActive: Boolean(row.is_active),
          lastOrderAt: row.last_order_at ?? undefined,
          name: row.full_name ?? row.email ?? 'Customer',
          role: 'customer',
          totalOrders: Number(row.total_orders ?? 0),
          totalSpent: Number(row.total_spent ?? 0),
        })),
      );
      setPayments(
        (paymentRows.data ?? []).map((row: any) => ({
          amount: Number(row.amount ?? 0),
          createdAt: row.created_at,
          customerName: row.customer_name ?? 'Customer',
          id: row.id,
          methodCode: row.method_code ?? '',
          notes: row.notes ?? undefined,
          orderId: row.order_id,
          paymentMethodLabel: row.payment_method_label ?? row.method_code ?? 'Payment',
          proofUrl: row.proof_url ?? undefined,
          referenceCode: row.reference_code ?? undefined,
          referenceNumber: row.reference_number ?? 'N/A',
          statusCode: row.status_code ?? 'unpaid',
          updatedAt: row.updated_at ?? undefined,
          verifiedBy: row.verified_by_name ?? undefined,
        })),
      );
      setPaymentMethods((paymentMethodRows.data ?? []).map(mapPaymentMethodRow));
      setPrintOptions((optionRows.data ?? []).map(mapCatalogOptionRow));
      setAuditLogs(
        (auditRows.data ?? []).map((row: any) => ({
          action: row.action,
          adminDisplayName: row.admin_display_name ?? undefined,
          adminUsername: row.admin_username ?? undefined,
          createdAt: row.created_at,
          details: row.details ?? undefined,
          entityId: row.entity_id,
          entityType: row.entity_type,
          id: row.id,
        })),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load admin data.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleLogout() {
    setIsSigningOut(true);

    try {
      await signOut();
      navigate('/login');
    } finally {
      setIsSigningOut(false);
    }
  }

  const filteredOrders = orders.filter((order) => {
    const keyword = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !keyword ||
      order.customerName.toLowerCase().includes(keyword) ||
      order.referenceNumber.toLowerCase().includes(keyword) ||
      (order.customerEmail || '').toLowerCase().includes(keyword);
    const matchesStatus = orderFilter === 'all' || getAdminOrderStatus(order) === orderFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredPayments = payments.filter((payment) => {
    const keyword = paymentSearch.trim().toLowerCase();
    const matchesSearch =
      !keyword ||
      payment.customerName.toLowerCase().includes(keyword) ||
      payment.referenceNumber.toLowerCase().includes(keyword);
    const matchesStatus = paymentFilter === 'all' || payment.statusCode === paymentFilter;
    return matchesSearch && matchesStatus;
  });

  const filteredCustomers = customers.filter((customer) => {
    const keyword = customerSearch.trim().toLowerCase();
    return (
      !keyword ||
      customer.name.toLowerCase().includes(keyword) ||
      customer.email.toLowerCase().includes(keyword) ||
      customer.contact.toLowerCase().includes(keyword)
    );
  });

  const filteredOptions = printOptions.filter((option) => option.groupCode === optionGroupFilter);

  const pendingPaymentsCount = payments.filter((item) => item.statusCode !== 'paid').length;
  const jobBatchGroups = useMemo(() => {
    const groups = new Map<string, Order[]>();

    for (const order of orders) {
      if (
        order.paymentStatus !== PaymentStatus.PAID ||
        order.orderStatus === OrderStatus.COMPLETED ||
        order.orderStatus === OrderStatus.CANCELLED
      ) {
        continue;
      }

      const batchLabel =
        order.settings.paperSize || order.settings.paperSizeCode || 'Unspecified Paper Size';
      const currentGroup = groups.get(batchLabel) ?? [];
      currentGroup.push(order);
      groups.set(batchLabel, currentGroup);
    }

    return Array.from(groups.entries())
      .map(([label, items]) => ({
        items: items.sort((left, right) => left.queueNumber - right.queueNumber),
        label,
      }))
      .sort((left, right) => left.label.localeCompare(right.label));
  }, [orders]);
  const totalJobBatchOrders = jobBatchGroups.reduce((sum, group) => sum + group.items.length, 0);
  const orderStatusCounts = useMemo(() => {
    return orders.reduce(
      (acc, order) => {
        const status = getAdminOrderStatus(order);
        acc[status] = (acc[status] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
  }, [orders]);
  const totalCustomerSales = useMemo(
    () => Array.from(customerPaidSalesById.values()).reduce((sum, value) => sum + value, 0),
    [customerPaidSalesById],
  );
  const paidPaymentsTotal = payments
    .filter((payment) => payment.statusCode === PaymentStatus.PAID)
    .reduce((sum, payment) => sum + payment.amount, 0);
  const activeMetrics = useMemo<DashboardMetric[]>(() => {
    if (activeTab === 'orders') {
      return [
        {
          icon: ShoppingBag,
          label: 'Total Orders',
          tone: 'indigo',
          value: orders.length,
        },
        {
          icon: Clock3,
          label: 'Pending',
          tone: 'amber',
          value:
            (orderStatusCounts[OrderStatus.PENDING_PAYMENT] ?? 0) +
            (orderStatusCounts[OrderStatus.PENDING_VERIFICATION] ?? 0),
        },
        {
          icon: RefreshCw,
          label: 'In Progress',
          tone: 'blue',
          value:
            (orderStatusCounts[OrderStatus.UNDER_REVIEW] ?? 0) +
            (orderStatusCounts[OrderStatus.PRINTING] ?? 0) +
            (orderStatusCounts[OrderStatus.READY_FOR_PICKUP] ?? 0),
        },
        {
          icon: CheckCircle2,
          label: 'Completed',
          tone: 'green',
          value: orderStatusCounts[OrderStatus.COMPLETED] ?? 0,
        },
      ];
    }

    if (activeTab === 'queue') {
      return [
        { icon: Layers3, label: 'Paper Groups', tone: 'indigo', value: jobBatchGroups.length },
        { icon: Package, label: 'Paid Jobs', tone: 'blue', value: totalJobBatchOrders },
        {
          icon: RefreshCw,
          label: 'Printing Now',
          tone: 'amber',
          value: orderStatusCounts[OrderStatus.PRINTING] ?? 0,
        },
        {
          icon: CheckCircle2,
          label: 'Ready Pickup',
          tone: 'purple',
          value: orderStatusCounts[OrderStatus.READY_FOR_PICKUP] ?? 0,
        },
      ];
    }

    if (activeTab === 'payments') {
      return [
        { icon: CreditCard, label: 'Payment Records', tone: 'indigo', value: payments.length },
        {
          icon: Clock3,
          label: 'Pending Review',
          tone: 'amber',
          value: payments.filter((payment) => payment.statusCode === PaymentStatus.PENDING_VERIFICATION)
            .length,
        },
        {
          icon: CheckCircle2,
          label: 'Paid',
          tone: 'green',
          value: payments.filter((payment) => payment.statusCode === PaymentStatus.PAID).length,
        },
        {
          icon: RefreshCw,
          label: 'Rejected',
          tone: 'orange',
          value: payments.filter((payment) => payment.statusCode === PaymentStatus.REJECTED).length,
        },
      ];
    }

    if (activeTab === 'customers') {
      return [
        { icon: Users, label: 'Total Customers', tone: 'indigo', value: customers.length },
        {
          icon: CheckCircle2,
          label: 'Active',
          tone: 'green',
          value: customers.filter((customer) => customer.isActive).length,
        },
        {
          icon: Clock3,
          label: 'Disabled',
          tone: 'amber',
          value: customers.filter((customer) => !customer.isActive).length,
        },
        {
          icon: CreditCard,
          label: 'Total Sales',
          tone: 'blue',
          value: formatCurrency(totalCustomerSales),
        },
      ];
    }

    if (activeTab === 'settings') {
      return [
        { icon: Settings, label: 'Payment Methods', tone: 'indigo', value: paymentMethods.length },
        { icon: Layers3, label: 'Print Options', tone: 'blue', value: printOptions.length },
        { icon: Package, label: 'Option Groups', tone: 'amber', value: optionGroups.length },
        {
          icon: CheckCircle2,
          label: 'Active Methods',
          tone: 'green',
          value: paymentMethods.filter((method) => method.isActive !== false).length,
        },
      ];
    }

    return [
      { icon: History, label: 'Audit Events', tone: 'indigo', value: auditLogs.length },
      {
        icon: ShoppingBag,
        label: 'Order Updates',
        tone: 'blue',
        value: auditLogs.filter((log) => log.entityType === 'print_orders').length,
      },
      {
        icon: Users,
        label: 'Customer Updates',
        tone: 'amber',
        value: auditLogs.filter((log) => log.entityType === 'profiles').length,
      },
      {
        icon: CreditCard,
        label: 'Paid Activity',
        tone: 'green',
        value: formatCurrency(paidPaymentsTotal),
      },
    ];
  }, [
    activeTab,
    auditLogs,
    customers,
    jobBatchGroups.length,
    orderStatusCounts,
    orders.length,
    paidPaymentsTotal,
    paymentMethods,
    payments,
    printOptions.length,
    totalCustomerSales,
    totalJobBatchOrders,
  ]);
  const selectedOrderDocuments = useMemo<OrderDocumentRecord[]>(() => {
    if (!selectedOrder) {
      return [];
    }

    const records: OrderDocumentRecord[] = (selectedOrder.submissionFiles ?? []).map((asset, index) => ({
      asset,
      description:
        asset.path || asset.url
          ? 'Stored in Supabase Storage and ready to open.'
          : 'Legacy order entry. Only the file name was saved for this order.',
      id: `submission-${index}-${asset.name}`,
      kind: 'submission',
      label: asset.name,
    }));

    if (selectedOrder.submissionType === SubmissionType.LINK && selectedOrder.fileLink) {
      records.push({
        asset: {
          name: 'Shared submission link',
          path: selectedOrder.fileLink,
          url: selectedOrder.fileLink,
        },
        description: 'Customer sent an external document link.',
        id: 'submission-link',
        kind: 'submission_link',
        label: 'Shared link',
      });
    }

    if (selectedOrder.paymentProof) {
      records.push({
        asset: selectedOrder.paymentProof,
        description:
          selectedOrder.paymentProof.path || selectedOrder.paymentProof.url
            ? 'Uploaded payment proof.'
            : 'Legacy payment proof entry. Only the file name was saved for this order.',
        id: 'payment-proof',
        kind: 'payment_proof',
        label: 'Payment proof',
      });
    }

    return records;
  }, [selectedOrder]);

  const activePreviewDocument =
    selectedOrderDocuments.find((document) => document.id === previewDocumentId) ?? null;
  const selectedAuditLog = auditLogs.find((log) => log.id === selectedAuditLogId) ?? null;
  const selectedAuditEntry: AuditTrailEntry | null = selectedAuditLog
    ? buildAuditTrailEntry(selectedAuditLog)
    : null;

  useEffect(() => {
    setAssetPreviewUrl('');
    setDocumentError('');
    setIsPreviewExpanded(false);
    setPreviewDocumentId('');

    if (!isOrderModalOpen) {
      return;
    }

    const initialPreviewableDocument = selectedOrderDocuments.find((document) =>
      isPreviewableAsset(document.asset),
    );

    if (initialPreviewableDocument) {
      void handlePreviewDocument(initialPreviewableDocument);
    }
  }, [isOrderModalOpen, selectedOrderId, selectedOrderDocuments]);

  async function saveOrder(orderId: string, updates: Parameters<typeof updateOrder>[1]) {
    setIsSaving(true);
    const updated = await updateOrder(orderId, updates);
    if (!updated) {
      setError('Unable to update this order.');
      setIsSaving(false);
      return;
    }
    setFeedback('Order updated successfully.');
    await loadAdminData();
    setIsSaving(false);
  }

  function openOrderModal(orderId: string) {
    setSelectedOrderId(orderId);
    setIsOrderModalOpen(true);
    setIsStatusMenuOpen(false);
  }

  function closeOrderModal() {
    setIsOrderModalOpen(false);
    setIsPreviewExpanded(false);
    setIsStatusMenuOpen(false);
  }

  function openCustomerOrdersModal(customerId: string) {
    setSelectedCustomerId(customerId);
    setIsCustomerOrdersModalOpen(true);
  }

  function closeCustomerOrdersModal() {
    setIsCustomerOrdersModalOpen(false);
    setSelectedCustomerId('');
  }

  function openCustomerOrderDetails(orderId: string) {
    setIsCustomerOrdersModalOpen(false);
    openOrderModal(orderId);
  }

  function openAuditModal(logId: string) {
    setSelectedAuditLogId(logId);
    setIsAuditModalOpen(true);
  }

  function closeAuditModal() {
    setIsAuditModalOpen(false);
    setSelectedAuditLogId('');
  }

  function renderPreviewSurface(expanded = false) {
    const frameHeightClass = expanded ? 'h-[78vh]' : 'h-[320px] sm:h-[560px]';
    const placeholderHeightClass = expanded ? 'h-[78vh]' : 'h-[260px] sm:h-[420px]';
    const imageClass = expanded
      ? 'h-[78vh] w-full object-contain'
      : 'max-h-[320px] w-full object-contain sm:max-h-[560px]';

    if (isResolvingDocument) {
      return (
        <div
          className={cn(
            'flex items-center justify-center rounded-[1.25rem] border border-dashed border-slate-200 bg-white px-4 text-center text-sm font-medium text-slate-500',
            placeholderHeightClass,
          )}
        >
          Preparing the document preview...
        </div>
      );
    }

    if (assetPreviewUrl && activePreviewDocument) {
      if (isImageDocument(activePreviewDocument.asset)) {
        return (
          <div className="overflow-hidden rounded-[1.25rem] border border-slate-200 bg-slate-950">
            <img src={assetPreviewUrl} alt={activePreviewDocument.label} className={imageClass} />
          </div>
        );
      }

      return (
        <div className="overflow-hidden rounded-[1.25rem] border border-slate-200 bg-slate-950">
          <iframe
            title={activePreviewDocument.label}
            src={assetPreviewUrl}
            className={cn('w-full bg-white', frameHeightClass)}
          />
        </div>
      );
    }

    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-[1.25rem] border border-dashed border-slate-200 bg-white px-4 text-center text-sm font-medium text-slate-500',
          placeholderHeightClass,
        )}
      >
        {documentError ||
          'Previewable uploads will appear here. Legacy orders that only saved a file name cannot be rendered.'}
      </div>
    );
  }

  async function handleStatusUpdate(updates: Parameters<typeof updateOrder>[1]) {
    if (!selectedOrder) {
      return;
    }

    await saveOrder(selectedOrder.id, updates);
    setIsStatusMenuOpen(false);
  }

  async function toggleCustomer(customer: CustomerRecord) {
    if (!supabase) return;
    setIsSaving(true);
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ is_active: !customer.isActive })
      .eq('id', customer.id);
    if (updateError) setError(updateError.message);
    else setFeedback(`Customer ${customer.isActive ? 'deactivated' : 'activated'} successfully.`);
    await loadAdminData();
    setIsSaving(false);
  }

  async function savePaymentMethod() {
    if (!supabase) return;
    setIsSaving(true);
    try {
      const payload = {
        account_name: paymentMethodForm.accountName || null,
        account_number: paymentMethodForm.accountNumber || null,
        code: paymentMethodForm.code.trim(),
        details: paymentMethodForm.details,
        instructions: paymentMethodForm.instructions || null,
        label: paymentMethodForm.label.trim(),
        qr_payload: paymentMethodForm.qrPayload || null,
      };
      const query = editingPaymentMethodId
        ? supabase.from('payment_methods').update(payload).eq('id', editingPaymentMethodId)
        : supabase.from('payment_methods').insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setFeedback('Payment method saved.');
      setEditingPaymentMethodId('');
      setPaymentMethodForm(getEmptyPaymentMethodForm());
      await loadAdminData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save payment method.');
    } finally {
      setIsSaving(false);
    }
  }

  async function saveOption() {
    if (!supabase) return;
    setIsSaving(true);
    try {
      const payload = {
        code: optionForm.code.trim(),
        description: optionForm.description.trim() || null,
        group_code: optionForm.groupCode,
        label: optionForm.label.trim(),
        metadata: buildOptionMetadata(optionForm),
        pricing: buildOptionPricing(optionForm),
      };
      const query = editingOptionId
        ? supabase.from('print_option_values').update(payload).eq('id', editingOptionId)
        : supabase.from('print_option_values').insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setFeedback('Print option saved.');
      setEditingOptionId('');
      setOptionForm(getEmptyOptionForm(optionGroupFilter));
      await loadAdminData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save print option.');
    } finally {
      setIsSaving(false);
    }
  }

  async function resolveDocumentUrl(documentRecord: OrderDocumentRecord) {
    if (documentRecord.asset.url) {
      return documentRecord.asset.url;
    }

    if (documentRecord.asset.path?.startsWith('http://') || documentRecord.asset.path?.startsWith('https://')) {
      return documentRecord.asset.path;
    }

    if (!documentRecord.asset.path) {
      throw new Error(
        'This order was saved before file storage was enabled. Only the file name is available.',
      );
    }

    if (!supabase || !isSupabaseConfigured) {
      throw new Error('Supabase storage is not configured yet.');
    }

    return resolveStoredAssetUrl(supabase, documentRecord.asset);
  }

  async function handlePreviewDocument(documentRecord: OrderDocumentRecord) {
    setPreviewDocumentId(documentRecord.id);
    setDocumentError('');

    if (!isPreviewableAsset(documentRecord.asset)) {
      setAssetPreviewUrl('');
      setDocumentError(
        documentRecord.kind === 'submission_link'
          ? 'This document link opens in a new tab instead of rendering inline.'
          : 'This file type does not support inline preview yet. Use Open or Download.',
      );
      return;
    }

    setIsResolvingDocument(true);
    try {
      const url = await resolveDocumentUrl(documentRecord);
      if (!url) {
        throw new Error('Unable to prepare a preview for this file.');
      }
      setAssetPreviewUrl(buildAssetPreviewUrl(documentRecord.asset, url));
    } catch (caught) {
      setAssetPreviewUrl('');
      setDocumentError(caught instanceof Error ? caught.message : 'Unable to preview this file.');
    } finally {
      setIsResolvingDocument(false);
    }
  }

  async function handleOpenDocument(documentRecord: OrderDocumentRecord) {
    setDocumentError('');
    try {
      const url = await resolveDocumentUrl(documentRecord);
      if (!url) {
        throw new Error('Unable to open this file.');
      }

      const openedWindow = window.open(url, '_blank', 'noopener,noreferrer');
      if (!openedWindow) {
        throw new Error('Allow pop-ups in your browser to open uploaded files.');
      }
    } catch (caught) {
      setDocumentError(caught instanceof Error ? caught.message : 'Unable to open this file.');
    }
  }

  async function handleDownloadDocument(documentRecord: OrderDocumentRecord) {
    setDocumentError('');
    try {
      const url = await resolveDocumentUrl(documentRecord);
      if (!url) {
        throw new Error('Unable to download this file.');
      }

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.target = '_blank';
      anchor.rel = 'noreferrer';
      anchor.download = documentRecord.asset.name || documentRecord.label;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (caught) {
      setDocumentError(caught instanceof Error ? caught.message : 'Unable to download this file.');
    }
  }

  async function handlePrintDocument(documentRecord: OrderDocumentRecord) {
    setDocumentError('');

    if (!isPreviewableAsset(documentRecord.asset)) {
      await handleOpenDocument(documentRecord);
      return;
    }

    if (!isDirectlyPrintableAsset(documentRecord.asset)) {
      await handleOpenDocument(documentRecord);
      return;
    }

    setIsResolvingDocument(true);
    try {
      const url = await resolveDocumentUrl(documentRecord);
      if (!url) {
        throw new Error('Unable to prepare this file for printing.');
      }

      const printWindow = window.open('', '_blank', 'width=1080,height=900');
      if (!printWindow) {
        throw new Error('Allow pop-ups in your browser to print uploaded files.');
      }

      printWindow.document.write(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${documentRecord.label}</title>
    <style>
      html, body {
        margin: 0;
        min-height: 100%;
        background: #0f172a;
      }
      body {
        display: flex;
        align-items: center;
        justify-content: center;
      }
      iframe, img {
        width: 100vw;
        height: 100vh;
        border: 0;
        background: white;
        object-fit: contain;
      }
    </style>
  </head>
  <body>
    <div id="print-root"></div>
  </body>
</html>`);
      printWindow.document.close();

      const printRoot = printWindow.document.getElementById('print-root');
      if (!printRoot) {
        throw new Error('Unable to prepare the print window.');
      }

      const triggerPrint = () => {
        printWindow.focus();
        window.setTimeout(() => {
          printWindow.print();
        }, 200);
      };

      printWindow.onafterprint = () => {
        printWindow.close();
      };

      if (isImageDocument(documentRecord.asset)) {
        const image = printWindow.document.createElement('img');
        image.src = url;
        image.alt = documentRecord.label;
        image.onload = triggerPrint;
        image.onerror = () => {
          printWindow.close();
          setDocumentError('Unable to render this image for printing.');
        };
        printRoot.appendChild(image);
      } else {
        const frame = printWindow.document.createElement('iframe');
        frame.src = url;
        frame.title = documentRecord.label;
        frame.onload = triggerPrint;
        printRoot.appendChild(frame);
      }
    } catch (caught) {
      setDocumentError(caught instanceof Error ? caught.message : 'Unable to print this file.');
    } finally {
      setIsResolvingDocument(false);
    }
  }

  return (
    <div className="admin-dashboard ui-interaction-page space-y-6 pb-10 sm:space-y-8 sm:pb-14">
      {appMode !== 'supabase' && (
        <Banner
          tone="amber"
          text="Supabase is not configured. Admin data and document access only work with the live backend."
        />
      )}
      {error && <Banner tone="red" text={error} />}
      {feedback && <Banner tone="green" text={feedback} />}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[264px_minmax(0,1fr)] xl:items-start xl:gap-5">
        <aside className="admin-shell-card rounded-[2rem] p-4 sm:p-5 xl:sticky xl:top-5 xl:min-h-[calc(100vh-2.5rem)]">
          <div className="flex h-full flex-col gap-6">
            <Link to="/" className="flex items-center gap-3 rounded-[1.5rem]">
              <BrandMark className="h-12 w-12 rounded-2xl shadow-lg shadow-[rgba(53,106,246,0.22)]" iconClassName="h-5 w-5" />
              <div className="min-w-0">
                <p className="ui-card-title truncate text-slate-950">{APP_NAME}</p>
                <p className="ui-accent-kicker mt-1 text-[11px] uppercase text-[var(--site-primary)]">
                  Admin Portal
                </p>
              </div>
            </Link>

            <div className="h-px bg-slate-100" />

            <div className="flex-1 space-y-5">
              {tabGroups.map((group) => (
                <div key={group.label} className="space-y-2.5">
                  <p className="ui-accent-kicker px-3 text-[11px] uppercase text-slate-400">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {group.tabs.map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={cn(
                          'flex min-w-0 w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition',
                          activeTab === tab.id
                            ? 'bg-[var(--site-primary)] text-white shadow-lg shadow-[rgba(53,106,246,0.24)]'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <tab.icon className="h-5 w-5" />
                          <span className="ui-accent-copy text-[0.97rem]">{tab.label}</span>
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-1 text-[10px] font-black uppercase',
                            activeTab === tab.id
                              ? 'bg-white/18 text-white'
                              : 'bg-slate-100 text-slate-500',
                          )}
                        >
                          {tab.id === 'orders' && orders.length}
                          {tab.id === 'queue' && totalJobBatchOrders}
                          {tab.id === 'payments' && pendingPaymentsCount}
                          {tab.id === 'customers' && customers.length}
                          {tab.id === 'settings' && paymentMethods.length + printOptions.length}
                          {tab.id === 'audit' && auditLogs.length}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="admin-soft-card rounded-[1.6rem] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--site-primary-soft)] text-sm font-bold text-[var(--site-primary)]">
                  {getInitials(user?.name)}
                </div>
                <div className="min-w-0">
                  <p className="ui-accent-copy truncate text-sm text-slate-950">
                    {user?.name || 'SwiftPress Admin'}
                  </p>
                  <p className="ui-secondary-copy truncate text-sm text-slate-500">
                    {user?.username ? `@${user.username}` : 'admin'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={isSigningOut}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-[var(--site-primary)] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                {isSigningOut ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          </div>
        </aside>

        <div className="min-w-0 space-y-5">
          <section className="admin-shell-card overflow-hidden rounded-[2rem]">
            <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-5 xl:flex-row xl:items-center xl:justify-between xl:px-8">
              <div className="min-w-0">
                <h1 className="ui-section-title text-slate-950">{activeTabMeta.title}</h1>
                <p className="ui-secondary-copy mt-1 max-w-2xl text-slate-500">
                  {activeTabMeta.description}
                </p>
              </div>

              <div className="flex w-full flex-col gap-3 xl:w-auto xl:min-w-[320px] xl:flex-row xl:items-center xl:justify-end">
                {activeTab === 'orders' && (
                  <SearchBox
                    value={orderSearch}
                    onChange={setOrderSearch}
                    placeholder="Search by ID, customer, or email..."
                  />
                )}
                {activeTab === 'payments' && (
                  <SearchBox
                    value={paymentSearch}
                    onChange={setPaymentSearch}
                    placeholder="Search by customer or reference..."
                  />
                )}
                {activeTab === 'customers' && (
                  <SearchBox
                    value={customerSearch}
                    onChange={setCustomerSearch}
                    placeholder="Search by name, email, or contact..."
                  />
                )}
                {activeTab === 'settings' && (
                  <label className="w-full xl:min-w-[220px]">
                    <select
                      value={optionGroupFilter}
                      onChange={(event) => {
                        setOptionGroupFilter(event.target.value as CatalogOption['groupCode']);
                        setOptionForm((prev) => ({
                          ...prev,
                          groupCode: event.target.value as CatalogOption['groupCode'],
                        }));
                      }}
                      className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3"
                    >
                      {optionGroups.map((group) => (
                        <option key={group.code} value={group.code}>
                          {group.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <button
                  onClick={() => void loadAdminData()}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-indigo-200 hover:text-[var(--site-primary)]"
                >
                  <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="grid gap-3 px-5 py-5 sm:grid-cols-2 xl:grid-cols-4 xl:px-8">
              {activeMetrics.map((metric) => (
                <MetricCard key={metric.label} {...metric} />
              ))}
            </div>
          </section>

        <div className="space-y-6">
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <section className="admin-shell-card min-w-0 space-y-5 rounded-[2rem] p-4 sm:p-6">
                <div className="admin-scrollbar flex gap-2 overflow-x-auto pb-1">
                  {['all', ...orderFilterStatuses].map((status) => (
                    <FilterChip
                      key={String(status)}
                      active={orderFilter === String(status)}
                      label={status === 'all' ? 'All' : String(status)}
                      onClick={() => setOrderFilter(String(status))}
                    />
                  ))}
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="rounded-[1.75rem] border border-dashed border-slate-200 bg-slate-50 px-6 py-16 text-center text-sm font-medium text-slate-500">
                    No orders match the current search or status filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    {filteredOrders.map((order) => (
                      <article
                        key={order.id}
                        className={cn(
                          'rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm transition',
                          selectedOrderId === order.id
                            ? 'shadow-lg shadow-[rgba(53,106,246,0.12)] ring-1 ring-[rgba(53,106,246,0.12)]'
                            : 'hover:border-indigo-200 hover:bg-slate-50',
                        )}
                      >
                        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                          <div className="space-y-2">
                            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                              {order.referenceNumber}
                            </p>
                            <div>
                              <h3 className="text-xl font-bold text-slate-950">{order.customerName}</h3>
                              <p className="text-sm text-slate-500">
                                {order.customerEmail || order.customerContact || 'No contact details'}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[var(--site-primary-soft)] px-3 py-1 text-xs font-black text-[var(--site-primary)] ring-1 ring-[rgba(53,106,246,0.16)]">
                              Queue #{order.queueNumber}
                            </span>
                            <span className={cn('rounded-full px-3 py-1 text-xs font-bold', getAdminOrderStatusBadgeClasses(getAdminOrderStatus(order)))}>
                              {getAdminOrderStatus(order)}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-3 py-1 text-xs font-bold',
                                getAdminPaymentStatusBadgeClasses(order.paymentStatus),
                              )}
                            >
                              {getPaymentStatusLabel(order.paymentStatus)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 rounded-[1.4rem] bg-slate-50 p-3 sm:grid-cols-2 xl:grid-cols-4">
                          <div className="rounded-2xl bg-white px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Amount
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {formatCurrency(order.estimatedTotal)}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-white px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Paper Size
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {order.settings.paperSize || order.settings.paperSizeCode || 'Not set'}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-white px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Files
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {order.submissionFiles?.length ?? 0}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-white px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Received
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {new Date(order.submittedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <p className="flex items-center gap-2 text-sm leading-6 text-slate-500">
                            <FileText className="h-4 w-4 text-slate-400" />
                            {order.fileName || 'No file label saved for this order yet.'}
                          </p>
                          <button
                            onClick={() => openOrderModal(order.id)}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[rgba(53,106,246,0.22)] hover:bg-[var(--site-primary-strong)] sm:w-auto"
                          >
                            <Eye className="h-4 w-4" />
                            Review Order
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {false && (
                <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem] 2xl:sticky 2xl:top-24 2xl:h-fit">
                {selectedOrder ? (
                  <>
                    <div className="flex flex-col gap-4 border-b border-slate-100 pb-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                            Active Order
                          </p>
                          <h2 className="mt-2 text-2xl font-bold text-slate-950">
                            {selectedOrder.customerName}
                          </h2>
                          <p className="mt-2 text-sm text-slate-500">
                            {selectedOrder.referenceNumber} • Queue #{selectedOrder.queueNumber}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                            {getAdminOrderStatus(selectedOrder)}
                          </span>
                          <span className="rounded-full bg-[var(--site-warning-soft)] px-3 py-1 text-xs font-bold text-[var(--site-warning)]">
                            {selectedOrder.paymentStatus}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                            Contact
                          </p>
                          <p className="mt-1 font-semibold text-slate-950">
                            {selectedOrder.customerContact || 'No contact number'}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                            Payment Method
                          </p>
                          <p className="mt-1 font-semibold text-slate-950">
                            {selectedOrder.paymentMethod || 'Not set'}
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                            Pages / Copies
                          </p>
                          <p className="mt-1 font-semibold text-slate-950">
                            {selectedOrder.pageCount} page(s) • {selectedOrder.settings.copies} copy/copies
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                            Estimated Total
                          </p>
                          <p className="mt-1 font-semibold text-slate-950">
                            {formatCurrency(selectedOrder.estimatedTotal)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-3 sm:rounded-[1.75rem] sm:p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                            Uploaded Documents
                          </p>
                          <h3 className="mt-2 text-lg font-black text-slate-950">
                            Review what the customer submitted
                          </h3>
                        </div>
                        <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                          {selectedOrderDocuments.length} item(s)
                        </span>
                      </div>

                      {selectedOrderDocuments.length > 0 ? (
                        <div className="space-y-3">
                          {selectedOrderDocuments.map((documentRecord) => {
                            const Icon = getDocumentIcon(documentRecord.asset);
                            const canAccessDocument = Boolean(
                              documentRecord.asset.url || documentRecord.asset.path,
                            );
                            const canPreviewDocument =
                              canAccessDocument && isPreviewableAsset(documentRecord.asset);
                            const canDownloadDocument =
                              canAccessDocument && documentRecord.kind !== 'submission_link';
                            const canPrintDocument =
                              canAccessDocument && isDirectlyPrintableAsset(documentRecord.asset);
                            return (
                              <div
                                key={documentRecord.id}
                                className={cn(
                                  'rounded-[1.5rem] border bg-white p-4 shadow-sm',
                                  previewDocumentId === documentRecord.id
                                    ? 'border-indigo-200 shadow-[rgba(53,106,246,0.12)]'
                                    : 'border-slate-200',
                                )}
                              >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                  <div className="flex items-start gap-3">
                                    <div className="rounded-2xl bg-[var(--site-primary-soft)] p-3 text-[var(--site-primary)]">
                                      <Icon className="h-5 w-5" />
                                    </div>
                                    <div className="space-y-1">
                                      <p className="text-sm font-black text-slate-950">
                                        {documentRecord.label}
                                      </p>
                                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                                        {formatCode(documentRecord.kind)}
                                      </p>
                                      <p className="text-sm leading-6 text-slate-500">
                                        {documentRecord.description}
                                      </p>
                                      {!canAccessDocument && (
                                        <span className="inline-flex rounded-full bg-[#fff0e0] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-[#c2410c]">
                                          Legacy file name only
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap gap-2 sm:justify-end">
                                    <button
                                      disabled={!canPreviewDocument}
                                      onClick={() => void handlePreviewDocument(documentRecord)}
                                      title={
                                        canPreviewDocument
                                          ? 'Preview this document'
                                          : 'Preview is only available for files stored in Supabase Storage.'
                                      }
                                      className={cn(
                                        'rounded-xl px-3 py-2 text-xs font-bold transition',
                                        canPreviewDocument
                                          ? 'bg-[var(--site-primary)] text-white hover:bg-[var(--site-primary-strong)]'
                                          : 'cursor-not-allowed bg-slate-100 text-slate-400',
                                      )}
                                    >
                                      Preview
                                    </button>
                                    <button
                                      disabled={!canAccessDocument}
                                      onClick={() => void handleOpenDocument(documentRecord)}
                                      title={
                                        canAccessDocument
                                          ? 'Open this document'
                                          : 'This legacy order only saved the file name.'
                                      }
                                      className={cn(
                                        'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                        canAccessDocument
                                          ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]'
                                          : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                      )}
                                    >
                                      Open
                                    </button>
                                    {documentRecord.kind !== 'submission_link' && (
                                      <button
                                        disabled={!canDownloadDocument}
                                        onClick={() => void handleDownloadDocument(documentRecord)}
                                        title={
                                          canDownloadDocument
                                            ? 'Download this document'
                                            : 'Download is only available for stored files.'
                                        }
                                        className={cn(
                                          'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                          canDownloadDocument
                                            ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]'
                                            : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                        )}
                                      >
                                        Download
                                      </button>
                                    )}
                                    <button
                                      disabled={!canPrintDocument}
                                        onClick={() => void handlePrintDocument(documentRecord)}
                                        title={
                                          canPrintDocument
                                            ? 'Print this previewable document'
                                            : 'Print is available for files the browser can render directly.'
                                        }
                                        className={cn(
                                          'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                          canPrintDocument
                                            ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]'
                                            : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                        )}
                                      >
                                        Print
                                      </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500">
                          No uploaded documents were saved for this order yet.
                        </div>
                      )}

                      <div className="space-y-3 rounded-[1.25rem] border border-slate-200 bg-white p-3 sm:rounded-[1.5rem] sm:p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                              Preview
                            </p>
                            <h4 className="mt-2 text-lg font-black text-slate-950">
                              {activePreviewDocument?.label || 'Choose a previewable file'}
                            </h4>
                          </div>

                          {activePreviewDocument && assetPreviewUrl && (
                            <div className="flex flex-wrap gap-2">
                              <button
                                onClick={() => void handleOpenDocument(activePreviewDocument)}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                              >
                                <ExternalLink className="h-4 w-4" />
                                Open in New Tab
                              </button>
                              {activePreviewDocument.kind !== 'submission_link' && (
                                <button
                                  onClick={() => void handleDownloadDocument(activePreviewDocument)}
                                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                                >
                                  <Download className="h-4 w-4" />
                                  Download
                                </button>
                              )}
                              {isDirectlyPrintableAsset(activePreviewDocument.asset) && (
                                <button
                                  onClick={() => void handlePrintDocument(activePreviewDocument)}
                    className="rounded-xl bg-[var(--site-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--site-primary-strong)]"
                                >
                                  Print Now
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {isResolvingDocument ? (
                          <div className="flex h-[240px] items-center justify-center rounded-[1.25rem] border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-sm font-medium text-slate-500 sm:h-[360px] sm:rounded-[1.5rem]">
                            Preparing the document preview...
                          </div>
                        ) : assetPreviewUrl && activePreviewDocument ? (
                          isImageDocument(activePreviewDocument.asset) ? (
                            <div className="overflow-hidden rounded-[1.25rem] border border-slate-200 bg-slate-950 sm:rounded-[1.5rem]">
                              <img
                                src={assetPreviewUrl}
                                alt={activePreviewDocument.label}
                                className="max-h-[300px] w-full object-contain sm:max-h-[480px]"
                              />
                            </div>
                          ) : (
                            <div className="overflow-hidden rounded-[1.25rem] border border-slate-200 bg-slate-950 sm:rounded-[1.5rem]">
                              <iframe
                                title={activePreviewDocument.label}
                                src={assetPreviewUrl}
                                className="h-[300px] w-full bg-white sm:h-[480px]"
                              />
                            </div>
                          )
                        ) : (
                          <div className="flex h-[220px] items-center justify-center rounded-[1.25rem] border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-sm font-medium text-slate-500 sm:h-[260px] sm:rounded-[1.5rem] sm:px-6">
                            {documentError ||
                              'Previewable uploads will appear here. Legacy orders that only saved a file name cannot be rendered.'}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-4">
                      <label className="space-y-2 text-sm font-bold text-slate-700">
                        Admin Notes
                        <textarea
                          value={orderNotes}
                          onChange={(event) => setOrderNotes(event.target.value)}
                          className="h-28 w-full rounded-[1.5rem] border border-slate-200 bg-slate-50 px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                        />
                      </label>

                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                          Update Order Status
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {getAllowedOrderStatuses(selectedOrder.paymentStatus).map((status) => (
                            <FilterChip
                              key={status}
                              active={getAdminOrderStatus(selectedOrder) === status}
                              label={status}
                              onClick={() => void saveOrder(selectedOrder.id, { orderStatus: status })}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                          Update Payment Status
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {[
                            PaymentStatus.UNPAID,
                            PaymentStatus.PENDING_VERIFICATION,
                            PaymentStatus.PAID,
                            PaymentStatus.REJECTED,
                          ].map((status) => (
                            <FilterChip
                              key={status}
                              active={selectedOrder.paymentStatus === status}
                              label={status}
                              onClick={() => void saveOrder(selectedOrder.id, { paymentStatus: status })}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        onClick={() => void saveOrder(selectedOrder.id, { adminNotes: orderNotes })}
                        disabled={isSaving}
                        className="rounded-xl bg-[var(--site-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--site-primary-strong)] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Save Notes
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex min-h-[320px] items-center justify-center rounded-[1.5rem] border border-dashed border-slate-200 bg-slate-50 px-4 text-center text-sm font-medium text-slate-500 sm:min-h-[560px] sm:rounded-[1.75rem] sm:px-6">
                    Choose an order on the left to open its document workspace, payment review, and
                    admin notes.
                  </div>
                )}
                </section>
              )}
            </div>
          )}

          {activeTab === 'queue' && (
            <section className="admin-shell-card space-y-4 rounded-[2rem] p-4 sm:space-y-5 sm:p-6">
              {jobBatchGroups.length === 0 ? (
                <div className="rounded-[1.75rem] border border-dashed border-slate-200 bg-slate-50 px-6 py-16 text-center text-sm font-medium text-slate-500">
                  No paid jobs are ready for batching yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {jobBatchGroups.map((group) => (
                    <section
                      key={group.label}
                      className="admin-soft-card rounded-[1.75rem] p-4 sm:p-5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="text-xl font-black text-slate-950">{group.label}</h3>
                        </div>
                        <span className="w-fit rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                          {group.items.length} job(s)
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {group.items.map((order) => (
                          <div
                            key={order.id}
                            className="rounded-[1.35rem] border border-slate-200 bg-white p-4 shadow-sm"
                          >
                            <div>
                              <p className="text-lg font-bold text-slate-950">{order.customerName}</p>
                              <p className="mt-1 text-sm text-slate-500">Queue #{order.queueNumber}</p>
                            </div>
                            <button
                              onClick={() => openOrderModal(order.id)}
                              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                            >
                              Open Order
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'payments' && (
            <section className="admin-shell-card space-y-4 rounded-[2rem] p-4 sm:space-y-5 sm:p-6">
              <div className="admin-scrollbar flex gap-2 overflow-x-auto pb-1">
                {['all', 'unpaid', 'pending_verification', 'paid', 'rejected'].map((status) => (
                  <FilterChip
                    key={status}
                    active={paymentFilter === status}
                    label={status === 'all' ? 'All' : formatCode(status)}
                    onClick={() => setPaymentFilter(status)}
                  />
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
                {filteredPayments.map((payment) => (
                  <div
                    key={payment.id}
                    className="rounded-[1.6rem] border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                          {payment.referenceNumber}
                        </p>
                        <h3 className="mt-2 text-lg font-bold text-slate-950">{payment.customerName}</h3>
                        <p className="mt-1 text-sm text-slate-500">{payment.paymentMethodLabel}</p>
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-3 py-1 text-[10px] font-black uppercase',
                          getAdminPaymentStatusBadgeClasses(payment.statusCode),
                        )}
                      >
                        {getPaymentStatusLabel(payment.statusCode)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Amount
                        </p>
                        <p className="mt-1 font-black text-slate-950">{formatCurrency(payment.amount)}</p>
                      </div>
                      <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Updated
                        </p>
                        <p className="mt-1 font-black text-slate-950">
                          {new Date(payment.updatedAt || payment.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => openOrderModal(payment.orderId)}
                        className="w-full rounded-xl border border-[rgba(53,106,246,0.18)] bg-[var(--site-primary-soft)] px-4 py-2 text-sm font-bold text-[var(--site-primary)] hover:bg-[var(--site-primary-soft)] sm:w-auto"
                      >
                        Open Order
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'customers' && (
            <section className="admin-shell-card space-y-4 rounded-[2rem] p-4 sm:space-y-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
                {filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="rounded-[1.6rem] border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                  >
                    <div>
                      <h3 className="text-lg font-bold text-slate-950">{customer.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">{customer.email || 'No email saved'}</p>
                      <p className="text-sm text-slate-500">
                        {customer.contact || 'No contact number'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => openCustomerOrdersModal(customer.id)}
                        className="rounded-2xl bg-white px-4 py-3 text-left ring-1 ring-slate-200 transition hover:bg-[var(--site-primary-soft)]/35 hover:ring-[rgba(53,106,246,0.22)]"
                      >
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Orders
                        </p>
                        <p className="mt-1 font-black text-slate-950">{customer.totalOrders}</p>
                        <p className="mt-2 text-xs font-bold text-[var(--site-primary)]">View orders</p>
                      </button>
                      <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Sales
                        </p>
                        <p className="mt-1 font-black text-slate-950">
                          {formatCurrency(customerPaidSalesById.get(customer.id) ?? 0)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                          Status
                        </p>
                        <p className="mt-1 font-semibold text-slate-950">
                          {customer.isActive ? 'Active account' : 'Disabled account'}
                        </p>
                      </div>
                      <button
                        onClick={() => void toggleCustomer(customer)}
                        className={cn(
                          'w-full rounded-xl px-4 py-2 text-sm font-bold text-white sm:w-auto',
                          customer.isActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[var(--site-primary)] hover:bg-[var(--site-primary-strong)]',
                        )}
                      >
                        {customer.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'settings' && (
            <section className="admin-shell-card space-y-5 rounded-[2rem] p-4 sm:space-y-6 sm:p-6">
              <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,0.95fr)_minmax(400px,0.85fr)]">
                <div className="space-y-6">
                  <div className="admin-soft-card rounded-[1.75rem] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-950">Payment Methods</h3>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                        {paymentMethods.length}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                      {paymentMethods.map((method) => (
                        <div key={method.id} className="ui-mobile-card rounded-[1.5rem] border border-slate-200 bg-white p-4">
                          <p className="font-black text-slate-950">{method.label}</p>
                          <p className="mt-1 text-sm text-slate-500">{method.code}</p>
                          <p className="mt-3 text-sm text-slate-500">
                            {method.instructions || 'No instructions saved yet.'}
                          </p>
                          <button
                            onClick={() => {
                              setEditingPaymentMethodId(method.id);
                              setPaymentMethodForm(buildPaymentMethodForm(method));
                            }}
                            className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                          >
                            Edit Payment Method
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="admin-soft-card rounded-[1.75rem] p-4 sm:p-5">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                      <div>
                        <h3 className="text-lg font-black text-slate-950">Print Catalog</h3>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                      {filteredOptions.map((option) => (
                        <div key={option.id} className="ui-mobile-card rounded-[1.5rem] border border-slate-200 bg-white p-4">
                          <p className="font-black text-slate-950">{option.label}</p>
                          <p className="mt-1 text-sm text-slate-500">{option.code}</p>
                          <p className="mt-3 text-sm text-slate-500">
                            {option.description || 'No description saved yet.'}
                          </p>
                          <button
                            onClick={() => {
                              setEditingOptionId(option.id);
                              setOptionForm(buildOptionForm(option));
                            }}
                            className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                          >
                            Edit Option
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="admin-soft-card rounded-[1.75rem] p-4 sm:p-5">
                    <h3 className="text-lg font-black text-slate-950">
                      {editingPaymentMethodId ? 'Edit Payment Method' : 'Add Payment Method'}
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3">
                      <input value={paymentMethodForm.code} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, code: event.target.value }))} placeholder="Payment code" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.label} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, label: event.target.value }))} placeholder="Payment label" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.instructions} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, instructions: event.target.value }))} placeholder="Instructions for customers" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.accountName} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, accountName: event.target.value }))} placeholder="Account name" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.accountNumber} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, accountNumber: event.target.value }))} placeholder="Account number" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.qrPayload} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, qrPayload: event.target.value }))} placeholder="QR details" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <button onClick={() => void savePaymentMethod()} className="w-full rounded-xl bg-[var(--site-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--site-primary-strong)] sm:w-auto">Save Payment Method</button>
                        {editingPaymentMethodId && (
                          <button
                            onClick={() => {
                              setEditingPaymentMethodId('');
                              setPaymentMethodForm(getEmptyPaymentMethodForm());
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 sm:w-auto"
                          >
                            Clear Editor
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="admin-soft-card rounded-[1.75rem] p-4 sm:p-5">
                    <h3 className="text-lg font-black text-slate-950">
                      {editingOptionId ? 'Edit Print Option' : 'Add Print Option'}
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3">
                      <input value={optionForm.code} onChange={(event) => setOptionForm((prev) => ({ ...prev, code: event.target.value }))} placeholder="Option code" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={optionForm.label} onChange={(event) => setOptionForm((prev) => ({ ...prev, label: event.target.value }))} placeholder="Option label" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={optionForm.description} onChange={(event) => setOptionForm((prev) => ({ ...prev, description: event.target.value }))} placeholder="Short description" className="ui-site-field ui-label-copy rounded-2xl border border-slate-200 bg-white px-4 py-3" />

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="space-y-2 text-sm font-bold text-slate-700">
                          <span>Flat fee</span>
                          <input value={optionForm.flatPrice} onChange={(event) => setOptionForm((prev) => ({ ...prev, flatPrice: event.target.value }))} placeholder="0.00" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                        </label>
                        <label className="space-y-2 text-sm font-bold text-slate-700">
                          <span>Per copy</span>
                          <input value={optionForm.perCopyPrice} onChange={(event) => setOptionForm((prev) => ({ ...prev, perCopyPrice: event.target.value }))} placeholder="0.00" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                        </label>
                        <label className="space-y-2 text-sm font-bold text-slate-700">
                          <span>Per sheet</span>
                          <input value={optionForm.perPagePrice} onChange={(event) => setOptionForm((prev) => ({ ...prev, perPagePrice: event.target.value }))} placeholder="0.00" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                        </label>
                        <label className="space-y-2 text-sm font-bold text-slate-700">
                          <span>Rate multiplier</span>
                          <input value={optionForm.multiplier} onChange={(event) => setOptionForm((prev) => ({ ...prev, multiplier: event.target.value }))} placeholder="1" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="space-y-2 text-sm font-bold text-slate-700">
                          <span>Estimate minimum</span>
                          <input value={optionForm.priceRangeMin} onChange={(event) => setOptionForm((prev) => ({ ...prev, priceRangeMin: event.target.value }))} placeholder="0.00" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                        </label>
                        <label className="space-y-2 text-sm font-bold text-slate-700">
                          <span>Estimate maximum</span>
                          <input value={optionForm.priceRangeMax} onChange={(event) => setOptionForm((prev) => ({ ...prev, priceRangeMax: event.target.value }))} placeholder="0.00" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                        </label>
                      </div>

                      <div className="space-y-3 rounded-[1.25rem] border border-slate-200 bg-white p-4">
                        <div>
                          <p className="text-sm font-black text-slate-950">Paper-size pricing</p>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                          {paperSizePricingFields.map((field) => (
                            <label key={field.code} className="space-y-2 text-sm font-bold text-slate-700">
                              <span>{field.label}</span>
                              <input value={optionForm[field.formKey]} onChange={(event) => setOptionForm((prev) => ({ ...prev, [field.formKey]: event.target.value }))} placeholder="0.00" inputMode="decimal" className="ui-site-field ui-label-copy w-full rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <button onClick={() => void saveOption()} className="w-full rounded-xl bg-[var(--site-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--site-primary-strong)] sm:w-auto">Save Option</button>
                        {editingOptionId && (
                          <button
                            onClick={() => {
                              setEditingOptionId('');
                              setOptionForm(getEmptyOptionForm(optionGroupFilter));
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 sm:w-auto"
                          >
                            Clear Editor
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'audit' && (
            <section className="admin-shell-card space-y-5 rounded-[2rem] p-4 sm:space-y-6 sm:p-6">
              <div className="space-y-3">
                {auditLogs.length > 0 ? (
                  auditLogs.map((log) => {
                    const entry = buildAuditTrailEntry(log);
                    const isSelected = isAuditModalOpen && selectedAuditLog?.id === log.id;

                    return (
                      <article
                        key={log.id}
                        className={cn(
                          'ui-mobile-card rounded-[1.25rem] border p-4 shadow-sm transition',
                          isSelected
                            ? 'border-indigo-200 bg-white shadow-[rgba(53,106,246,0.12)]'
                            : 'border-slate-200 bg-slate-50/80 hover:border-indigo-200 hover:bg-white',
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => openAuditModal(log.id)}
                          className="w-full text-left"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <History className="h-4 w-4 text-indigo-500" />
                                <p className="ui-accent-copy text-sm text-slate-950">{entry.actionLabel}</p>
                                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ring-1 ring-slate-200">
                                  {entry.entityLabel}
                                </span>
                              </div>
                              <p className="ui-secondary-copy text-slate-600">
                                By {entry.actorLabel} on {entry.subjectLabel}
                              </p>
                            </div>
                            <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                              {entry.timestampLabel}
                            </p>
                          </div>
                          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                            <p className="ui-secondary-copy leading-6 text-slate-600">
                              {entry.summaryLabel}
                            </p>
                            <span className="ui-accent-copy inline-flex w-fit rounded-full bg-white px-3 py-1 text-[10px] uppercase text-slate-500 ring-1 ring-slate-200 transition hover:text-[var(--site-primary)]">
                              View details
                            </span>
                          </div>
                        </button>
                      </article>
                    );
                  })
                ) : (
                  <div className="rounded-[1.25rem] border border-dashed border-slate-200 bg-slate-50/80 px-5 py-8 text-sm text-slate-500">
                    No audit events found yet. Admin-triggered updates will appear here once they are saved in Supabase.
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
        </div>
      </div>

      {isCustomerOrdersModalOpen && selectedCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 px-3 py-4 sm:px-6 sm:py-8"
          onClick={closeCustomerOrdersModal}
        >
          <div
            className="ui-mobile-surface relative max-h-[calc(100vh-2rem)] w-full max-w-5xl overflow-y-auto rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100vh-4rem)] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                  Customer Orders
                </p>
                <h3 className="ui-card-title text-slate-950">{selectedCustomer.name}</h3>
                <p className="ui-secondary-copy text-slate-600">
                  {selectedCustomer.email || 'No email saved'}{selectedCustomer.contact ? ` | ${selectedCustomer.contact}` : ''}
                </p>
                <p className="ui-secondary-copy mt-2 text-slate-500">
                  {selectedCustomerOrders.length} order(s) linked to this customer
                </p>
              </div>

              <button
                onClick={closeCustomerOrdersModal}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                aria-label="Close customer orders"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-3">
              {selectedCustomerOrders.length > 0 ? (
                selectedCustomerOrders.map((order) => (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => openCustomerOrderDetails(order.id)}
                    className="ui-mobile-card w-full rounded-[1.5rem] border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-[rgba(53,106,246,0.22)] hover:bg-slate-50/70"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="space-y-2">
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
                          {order.referenceNumber}
                        </p>
                        <div>
                          <h4 className="text-lg font-bold text-slate-950">
                            {order.fileName || 'Untitled order'}
                          </h4>
                          <p className="mt-1 text-sm text-slate-500">
                            Updated {new Date(order.updatedAt || order.submittedAt).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('rounded-full px-3 py-1 text-xs font-bold', getAdminOrderStatusBadgeClasses(getAdminOrderStatus(order)))}>
                          {getAdminOrderStatus(order)}
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-3 py-1 text-xs font-bold',
                            getAdminPaymentStatusBadgeClasses(order.paymentStatus),
                          )}
                        >
                          {getPaymentStatusLabel(order.paymentStatus)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
                      <div className="rounded-2xl bg-slate-50 px-4 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Amount
                        </p>
                        <p className="mt-1 font-semibold text-slate-950">
                          {formatCurrency(order.estimatedTotal)}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-slate-50 px-4 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Queue
                        </p>
                        <p className="mt-1 font-semibold text-slate-950">#{order.queueNumber}</p>
                      </div>
                      <div className="rounded-2xl bg-slate-50 px-4 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Paper Size
                        </p>
                        <p className="mt-1 font-semibold text-slate-950">
                          {order.settings.paperSize || order.settings.paperSizeCode || 'Not set'}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-slate-50 px-4 py-3">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Submitted
                        </p>
                        <p className="mt-1 font-semibold text-slate-950">
                          {new Date(order.submittedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--site-primary)]">
                      <Eye className="h-4 w-4" />
                      Open order details
                    </div>
                  </button>
                ))
              ) : (
                <div className="rounded-[1.25rem] border border-dashed border-slate-200 bg-slate-50/80 px-5 py-8 text-sm text-slate-500">
                  No linked orders were found for this customer yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isAuditModalOpen && selectedAuditEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 px-3 py-4 sm:px-6 sm:py-8"
          onClick={closeAuditModal}
        >
          <div
            className="ui-mobile-surface relative max-h-[calc(100vh-2rem)] w-full max-w-4xl overflow-y-auto rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100vh-4rem)] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="ui-accent-kicker text-xs uppercase text-indigo-500">
                    Audit Details
                  </p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ring-1 ring-slate-200">
                    {selectedAuditEntry.entityLabel}
                  </span>
                </div>
                <h3 className="ui-card-title text-slate-950">{selectedAuditEntry.actionLabel}</h3>
                <p className="ui-secondary-copy text-slate-600">
                  By {selectedAuditEntry.actorLabel} on {selectedAuditEntry.subjectLabel}
                </p>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                  {selectedAuditEntry.timestampLabel}
                </p>
              </div>

              <button
                onClick={closeAuditModal}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                aria-label="Close audit details"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-[1.25rem] border border-slate-200 bg-slate-50/80 p-4">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                  What changed
                </p>
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  {selectedAuditEntry.summaryLabel}
                </p>
              </div>

              {selectedAuditEntry.changes.length > 0 ? (
                <div className="space-y-3">
                  {selectedAuditEntry.changes.map((change) => (
                    <div
                      key={change.label}
                      className="ui-mobile-card rounded-[1.25rem] border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                        {change.label}
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                        <div className="rounded-2xl bg-slate-50 px-4 py-3">
                          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                            Before
                          </p>
                          <p className="mt-1 text-sm font-semibold text-slate-700">{change.before}</p>
                        </div>
                        <div className="text-center text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                          to
                        </div>
                        <div className="rounded-2xl bg-emerald-50 px-4 py-3">
                          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-500">
                            After
                          </p>
                          <p className="mt-1 text-sm font-semibold text-emerald-900">
                            {change.after}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[1.25rem] border border-dashed border-slate-200 bg-slate-50/80 px-5 py-8 text-sm text-slate-500">
                  {selectedAuditEntry.emptyStateLabel}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isOrderModalOpen && selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 px-3 py-4 sm:px-6 sm:py-8"
          onClick={closeOrderModal}
        >
          <div
            className="relative max-h-[calc(100vh-2rem)] w-full max-w-7xl overflow-y-auto rounded-[2rem] border border-slate-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100vh-4rem)] sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                    Order Review
                  </p>
                  <h2 className="mt-2 text-2xl font-bold text-slate-950 sm:text-3xl">
                    {selectedOrder.customerName}
                  </h2>
                  <p className="mt-2 text-sm text-slate-500">
                    {selectedOrder.referenceNumber} | Queue #{selectedOrder.queueNumber}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className={cn('rounded-full px-3 py-1 text-xs font-bold', getAdminOrderStatusBadgeClasses(getAdminOrderStatus(selectedOrder)))}>
                    {getAdminOrderStatus(selectedOrder)}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-3 py-1 text-xs font-bold',
                      getAdminPaymentStatusBadgeClasses(selectedOrder.paymentStatus),
                    )}
                  >
                    {getPaymentStatusLabel(selectedOrder.paymentStatus)}
                  </span>

                  <div className="relative">
                    <button
                      onClick={() => setIsStatusMenuOpen((open) => !open)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                    >
                      Update Status
                      <ChevronDown
                        className={cn('h-4 w-4 transition-transform', isStatusMenuOpen && 'rotate-180')}
                      />
                    </button>

                    {isStatusMenuOpen && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-[320px] rounded-[1.5rem] border border-slate-200 bg-white p-4 shadow-xl">
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                              Order Status
                            </p>
                            <div className="grid gap-2">
                              {getAllowedOrderStatuses(selectedOrder.paymentStatus).map((status) => (
                                <button
                                  key={status}
                                  onClick={() => void handleStatusUpdate({ orderStatus: status })}
                                  className={cn(
                                    'rounded-xl border px-3 py-2 text-left text-sm font-bold transition',
                                    getAdminOrderStatus(selectedOrder) === status
                                    ? getAdminOrderStatusButtonClasses(status, true)
                                    : getAdminOrderStatusButtonClasses(status, false),
                                  )}
                                >
                                  {status}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-2">
                            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                              Payment Status
                            </p>
                            <div className="grid gap-2">
                              {paymentStatuses.map((status) => (
                                <button
                                  key={status}
                                  onClick={() => void handleStatusUpdate({ paymentStatus: status })}
                                  className={cn(
                                    'rounded-xl border px-3 py-2 text-left text-sm font-bold transition',
                                    getAdminPaymentStatusSelectedClasses(status),
                                  )}
                                >
                                  {getPaymentStatusLabel(status)}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={closeOrderModal}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                    aria-label="Close order review"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
                <div className="rounded-2xl bg-slate-50 px-4 py-3 xl:col-span-2">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Customer Details
                  </p>
                  <p className="mt-1 font-semibold text-slate-950">
                    {selectedOrder.customerContact || 'No contact number'}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {selectedOrder.customerEmail || 'No email saved'}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Paper Size
                  </p>
                  <p className="mt-1 font-semibold text-slate-950">
                    {selectedOrder.settings.paperSize || selectedOrder.settings.paperSizeCode || 'Not set'}
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Pages / Copies
                  </p>
                  <p className="mt-1 font-semibold text-slate-950">
                    {selectedOrder.pageCount} page(s) | {selectedOrder.settings.copies} copy/copies
                  </p>
                </div>
                <div className="rounded-2xl bg-slate-50 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    Payment Method
                  </p>
                  <p className="mt-1 font-semibold text-slate-950">
                    {selectedOrder.paymentMethod || 'Not set'}
                  </p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-700">
                    Estimated Total
                  </p>
                  <p className="mt-1 text-xl font-black text-amber-900">
                    {formatCurrency(selectedOrder.estimatedTotal)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(340px,0.8fr)]">
              <section className="space-y-4">
                <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                        Preview
                      </p>
                      <h3 className="mt-2 text-lg font-black text-slate-950">
                        {activePreviewDocument?.label || 'Choose a previewable file'}
                      </h3>
                    </div>

                    {activePreviewDocument && assetPreviewUrl && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => setIsPreviewExpanded(true)}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                        >
                          <Maximize2 className="h-4 w-4" />
                          Fullscreen
                        </button>
                        <button
                          onClick={() => void handleOpenDocument(activePreviewDocument)}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                        >
                          <ExternalLink className="h-4 w-4" />
                          Open
                        </button>
                        {activePreviewDocument.kind !== 'submission_link' && (
                          <button
                            onClick={() => void handleDownloadDocument(activePreviewDocument)}
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                          >
                            <Download className="h-4 w-4" />
                            Download
                          </button>
                        )}
                        {isDirectlyPrintableAsset(activePreviewDocument.asset) && (
                          <button
                            onClick={() => void handlePrintDocument(activePreviewDocument)}
                            className="rounded-xl bg-[var(--site-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--site-primary-strong)]"
                          >
                            Print
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-4">
                    {renderPreviewSurface()}
                  </div>
                </div>

                <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                  <label className="space-y-2 text-sm font-bold text-slate-700">
                    Admin Notes
                    <textarea
                      value={orderNotes}
                      onChange={(event) => setOrderNotes(event.target.value)}
                      className="h-28 w-full rounded-[1.5rem] border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </label>

                  <button
                    onClick={() => void saveOrder(selectedOrder.id, { adminNotes: orderNotes })}
                    disabled={isSaving}
                    className="mt-4 rounded-xl bg-[var(--site-primary)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--site-primary-strong)] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Save Notes
                  </button>
                </div>
              </section>

              <section className="space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                      Uploaded Documents
                    </p>
                    <h3 className="mt-2 text-lg font-black text-slate-950">
                      Review what the customer submitted
                    </h3>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                    {selectedOrderDocuments.length} item(s)
                  </span>
                </div>

                {selectedOrderDocuments.length > 0 ? (
                  <div className="space-y-3">
                    {selectedOrderDocuments.map((documentRecord) => {
                      const Icon = getDocumentIcon(documentRecord.asset);
                      const canAccessDocument = Boolean(
                        documentRecord.asset.url || documentRecord.asset.path,
                      );
                      const canPreviewDocument =
                        canAccessDocument && isPreviewableAsset(documentRecord.asset);
                      const canDownloadDocument =
                        canAccessDocument && documentRecord.kind !== 'submission_link';
                      const canPrintDocument =
                        canAccessDocument && isDirectlyPrintableAsset(documentRecord.asset);

                      return (
                        <div
                          key={documentRecord.id}
                          className={cn(
                            'rounded-[1.5rem] border bg-white p-4 shadow-sm',
                            previewDocumentId === documentRecord.id
                              ? 'border-indigo-200 shadow-[rgba(53,106,246,0.12)]'
                              : 'border-slate-200',
                          )}
                        >
                          <div className="flex flex-col gap-4">
                            <div className="flex items-start gap-3">
                              <div className="rounded-2xl bg-[var(--site-primary-soft)] p-3 text-[var(--site-primary)]">
                                <Icon className="h-5 w-5" />
                              </div>
                              <div className="space-y-1">
                                <p className="text-sm font-black text-slate-950">
                                  {documentRecord.label}
                                </p>
                                <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                                  {formatCode(documentRecord.kind)}
                                </p>
                                <p className="text-sm leading-6 text-slate-500">
                                  {documentRecord.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                disabled={!canPreviewDocument}
                                onClick={() => void handlePreviewDocument(documentRecord)}
                                className={cn(
                                  'rounded-xl px-3 py-2 text-xs font-bold transition',
                                  canPreviewDocument
                                    ? 'bg-[var(--site-primary)] text-white hover:bg-[var(--site-primary-strong)]'
                                    : 'cursor-not-allowed bg-slate-100 text-slate-400',
                                )}
                              >
                                Preview
                              </button>
                              <button
                                disabled={!canAccessDocument}
                                onClick={() => void handleOpenDocument(documentRecord)}
                                className={cn(
                                  'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                  canAccessDocument
                                    ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]'
                                    : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                )}
                              >
                                Open
                              </button>
                              {documentRecord.kind !== 'submission_link' && (
                                <button
                                  disabled={!canDownloadDocument}
                                  onClick={() => void handleDownloadDocument(documentRecord)}
                                  className={cn(
                                    'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                    canDownloadDocument
                                      ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]'
                                      : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                  )}
                                >
                                  Download
                                </button>
                              )}
                              <button
                                disabled={!canPrintDocument}
                                onClick={() => void handlePrintDocument(documentRecord)}
                                className={cn(
                                  'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                  canPrintDocument
                                    ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]'
                                    : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                )}
                              >
                                Print
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500">
                    No uploaded documents were saved for this order yet.
                  </div>
                )}
              </section>
            </div>

            {isPreviewExpanded && activePreviewDocument && (
              <div
                className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 px-3 py-4 sm:px-6 sm:py-8"
                onClick={() => setIsPreviewExpanded(false)}
              >
                <div
                  className="w-full max-w-7xl rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-2xl sm:p-6"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                        Fullscreen Preview
                      </p>
                      <h3 className="mt-2 text-xl font-black text-slate-950">
                        {activePreviewDocument.label}
                      </h3>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => void handleOpenDocument(activePreviewDocument)}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                      >
                        <ExternalLink className="h-4 w-4" />
                        Open
                      </button>
                      {activePreviewDocument.kind !== 'submission_link' && (
                        <button
                          onClick={() => void handleDownloadDocument(activePreviewDocument)}
                          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-[var(--site-primary)]"
                        >
                          <Download className="h-4 w-4" />
                          Download
                        </button>
                      )}
                      {isDirectlyPrintableAsset(activePreviewDocument.asset) && (
                        <button
                          onClick={() => void handlePrintDocument(activePreviewDocument)}
                          className="rounded-xl bg-[var(--site-primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--site-primary-strong)]"
                        >
                          Print
                        </button>
                      )}
                      <button
                        onClick={() => setIsPreviewExpanded(false)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                        aria-label="Close fullscreen preview"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4">{renderPreviewSurface(true)}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
