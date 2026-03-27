import React, { useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Download,
  Eye,
  ExternalLink,
  FileImage,
  FileText,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import { APP_NAME } from '../constants';
import { useApp } from '../store';
import {
  getAssetExtension,
  isPreviewableAsset,
  resolveStoredAssetUrl,
} from '../lib/orderAssets';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AdminAuditLog,
  BranchRecord,
  CatalogOption,
  CustomerRecord,
  Order,
  OrderStatus,
  PaymentMethodOption,
  PaymentRecord,
  PaymentStatus,
  SubmissionFileEntry,
  SubmissionType,
} from '../types';
import { cn, formatCurrency } from '../utils';

type AdminTab = 'orders' | 'queue' | 'payments' | 'customers' | 'settings' | 'audit';

type PaymentMethodForm = {
  code: string;
  label: string;
  instructions: string;
  accountName: string;
  accountNumber: string;
  qrPayload: string;
  detailsJson: string;
};

type BranchForm = {
  slug: string;
  name: string;
  address: string;
  contactNumber: string;
  email: string;
  metadataJson: string;
};

type OptionForm = {
  groupCode: CatalogOption['groupCode'];
  code: string;
  label: string;
  description: string;
  pricingJson: string;
  metadataJson: string;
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

const tabs: Array<{ id: AdminTab; icon: React.ElementType; label: string }> = [
  { id: 'orders', icon: ShoppingBag, label: 'Orders' },
  { id: 'queue', icon: SlidersHorizontal, label: 'Queue' },
  { id: 'payments', icon: CreditCard, label: 'Payments' },
  { id: 'customers', icon: Users, label: 'Customers' },
  { id: 'settings', icon: Settings, label: 'Settings' },
  { id: 'audit', icon: ShieldCheck, label: 'Audit Trail' },
];

const tabGroups: Array<{ label: string; tabs: typeof tabs }> = [
  {
    label: 'Operations',
    tabs: tabs.filter((tab) => tab.id === 'orders' || tab.id === 'queue' || tab.id === 'payments'),
  },
  {
    label: 'Management',
    tabs: tabs.filter((tab) => tab.id === 'customers' || tab.id === 'settings'),
  },
  {
    label: 'Security',
    tabs: tabs.filter((tab) => tab.id === 'audit'),
  },
];

const orderStatuses = [
  OrderStatus.SUBMITTED,
  OrderStatus.UNDER_REVIEW,
  OrderStatus.PENDING_PAYMENT,
  OrderStatus.PENDING_VERIFICATION,
  OrderStatus.READY_TO_PRINT,
  OrderStatus.PRINTING,
  OrderStatus.READY_FOR_PICKUP,
  OrderStatus.COMPLETED,
  OrderStatus.CANCELLED,
];

const optionGroups: Array<{ code: CatalogOption['groupCode']; label: string }> = [
  { code: 'paper_size', label: 'Paper Size' },
  { code: 'color_mode', label: 'Color Mode' },
  { code: 'print_side', label: 'Print Side' },
  { code: 'orientation', label: 'Orientation' },
  { code: 'finishing', label: 'Finishing' },
];

const ADMIN_UI_STORAGE_KEY = 'printflow.admin.ui-state.v1';

const queueColumns = [
  {
    description: 'New jobs and orders currently being checked by staff.',
    emptyState: 'No orders waiting for review right now.',
    label: 'Review',
    statuses: [OrderStatus.SUBMITTED, OrderStatus.UNDER_REVIEW],
  },
  {
    description: 'Orders that need customer payment or payment confirmation.',
    emptyState: 'No orders are waiting for payment right now.',
    label: 'Payment',
    statuses: [OrderStatus.PENDING_PAYMENT, OrderStatus.PENDING_VERIFICATION],
  },
  {
    description: 'Paid jobs that are cleared for printing or already in production.',
    emptyState: 'Nothing is in production right now.',
    label: 'Production',
    statuses: [OrderStatus.READY_TO_PRINT, OrderStatus.PRINTING],
  },
  {
    description: 'Finished jobs waiting to be handed over to the customer.',
    emptyState: 'No orders are ready for pickup right now.',
    label: 'Release',
    statuses: [OrderStatus.READY_FOR_PICKUP],
  },
];

const Banner: React.FC<{ text: string; tone: 'amber' | 'green' | 'red' }> = ({ text, tone }) => (
  <div
    className={cn(
      'rounded-2xl px-4 py-3 text-sm font-medium',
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
  <div className="relative max-w-md">
    <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
    <input
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-11 pr-4 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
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
      'whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-bold transition-all',
      active
        ? 'border-indigo-600 bg-indigo-600 text-white'
        : 'border-slate-200 bg-white text-slate-500 hover:border-indigo-200',
    )}
  >
    {label}
  </button>
);

const MiniStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-[1.5rem] border border-slate-200 bg-white px-4 py-3 shadow-sm shadow-slate-100/60 sm:rounded-[1.75rem] sm:px-5 sm:py-4">
    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{label}</p>
    <p className="mt-1.5 text-base font-black text-slate-900 sm:mt-2 sm:text-lg">{value}</p>
  </div>
);

function parseJsonObject(value: string) {
  if (!value.trim()) return {};
  const parsed = JSON.parse(value);
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') {
    throw new Error('JSON field must be an object.');
  }
  return parsed as Record<string, unknown>;
}

function prettyJson(value: Record<string, unknown>) {
  return JSON.stringify(value, null, 2);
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
      orderFilter: typeof parsed.orderFilter === 'string' ? parsed.orderFilter : fallback.orderFilter,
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

function formatDateTime(value: string | undefined) {
  if (!value) {
    return 'N/A';
  }

  return new Date(value).toLocaleString();
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function formatAuditFieldLabel(field: string) {
  const labels: Record<string, string> = {
    account_name: 'account name',
    account_number: 'account number',
    admin_notes: 'admin notes',
    amount: 'amount',
    code: 'code',
    contact_number: 'contact number',
    display_name: 'display name',
    email: 'email',
    estimated_total: 'estimated total',
    full_name: 'customer name',
    instructions: 'instructions',
    is_active: 'active status',
    label: 'label',
    method_code: 'payment method',
    name: 'name',
    order_status_code: 'order status',
    payment_method_code: 'payment method',
    payment_status_code: 'payment status',
    qr_payload: 'QR code',
    reference_number: 'reference number',
    slug: 'branch slug',
    status_code: 'status',
    username: 'username',
  };

  return labels[field] ?? formatCode(field).toLowerCase();
}

function getAuditSubjectLabel(record: Record<string, unknown> | null) {
  if (!record) {
    return '';
  }

  const candidates = [
    'reference_number',
    'display_name',
    'full_name',
    'customer_name',
    'label',
    'name',
    'username',
    'code',
    'slug',
    'email',
  ];

  for (const key of candidates) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return '';
}

function getChangedAuditFields(before: Record<string, unknown>, after: Record<string, unknown>) {
  const ignoredFields = new Set([
    'admin_account_id',
    'created_at',
    'id',
    'last_login_at',
    'profile_id',
    'updated_at',
  ]);

  return Array.from(new Set([...Object.keys(before), ...Object.keys(after)]))
    .filter((field) => !ignoredFields.has(field))
    .filter((field) => JSON.stringify(before[field]) !== JSON.stringify(after[field]))
    .map(formatAuditFieldLabel);
}

function getAuditHighlights(log: AdminAuditLog) {
  const details = isObjectRecord(log.details) ? log.details : null;

  if (!details) {
    return [] as string[];
  }

  if (log.action === 'linked') {
    return [details.display_name, details.username, details.email]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .slice(0, 3);
  }

  const before = isObjectRecord(details.before) ? details.before : null;
  const after = isObjectRecord(details.after) ? details.after : null;

  if (before && after) {
    return getChangedAuditFields(before, after).slice(0, 4);
  }

  const record = after ?? before;
  if (!record) {
    return [];
  }

  const subject = getAuditSubjectLabel(record);
  const extra = ['status_code', 'order_status_code', 'payment_status_code']
    .map((key) => record[key])
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .map((value) => formatCode(value).trim());

  return [subject, ...extra].filter(Boolean).slice(0, 3);
}

function getAuditSummary(log: AdminAuditLog) {
  const details = isObjectRecord(log.details) ? log.details : null;
  const actor = log.adminDisplayName || log.adminUsername || 'Admin';
  const entityLabel = formatCode(log.entityType).toLowerCase();
  const highlights = getAuditHighlights(log);

  if (details && typeof details.event === 'string' && details.event.trim()) {
    return {
      description: `${actor} activity was recorded for ${entityLabel}.`,
      highlights,
      title: details.event.trim(),
    };
  }

  const before = details && isObjectRecord(details.before) ? details.before : null;
  const after = details && isObjectRecord(details.after) ? details.after : null;
  const subject = getAuditSubjectLabel(after ?? before);

  if (log.action === 'insert') {
    return {
      description: `${actor} created a new ${entityLabel} entry.`,
      highlights,
      title: subject ? `Created ${subject}` : `Created ${entityLabel}`,
    };
  }

  if (log.action === 'update') {
    return {
      description:
        highlights.length > 0
          ? `${actor} updated ${highlights.join(', ')}.`
          : `${actor} updated this ${entityLabel} record.`,
      highlights,
      title: subject ? `Updated ${subject}` : `Updated ${entityLabel}`,
    };
  }

  if (log.action === 'delete') {
    return {
      description: `${actor} removed this ${entityLabel} entry.`,
      highlights,
      title: subject ? `Removed ${subject}` : `Removed ${entityLabel}`,
    };
  }

  if (log.action === 'linked') {
    return {
      description: `${actor} linked this admin account to the authentication record.`,
      highlights,
      title: subject ? `Linked ${subject}` : 'Linked admin account',
    };
  }

  return {
    description: `${actor} recorded ${formatCode(log.action).toLowerCase()} activity.`,
    highlights,
    title: `${formatCode(log.action)} ${entityLabel}`,
  };
}

function getQueueAction(order: Order) {
  if (order.orderStatus === OrderStatus.SUBMITTED) {
    return {
      helper: 'Start checking the job details and instructions.',
      label: 'Start Review',
      updates: { orderStatus: OrderStatus.UNDER_REVIEW } as Partial<Order>,
    };
  }

  if (order.orderStatus === OrderStatus.UNDER_REVIEW) {
    return {
      helper: 'Move this job to the payment stage.',
      label: 'Request Payment',
      updates: { orderStatus: OrderStatus.PENDING_PAYMENT } as Partial<Order>,
    };
  }

  if (order.orderStatus === OrderStatus.PENDING_PAYMENT) {
    return {
      helper: 'Customer has paid or payment is now being checked.',
      label: 'Await Verification',
      updates: {
        orderStatus: OrderStatus.PENDING_VERIFICATION,
        paymentStatus: PaymentStatus.PENDING_VERIFICATION,
      } as Partial<Order>,
    };
  }

  if (order.orderStatus === OrderStatus.PENDING_VERIFICATION) {
    return {
      helper: 'Payment is good and this order can enter production.',
      label: 'Approve for Print',
      updates: {
        orderStatus: OrderStatus.READY_TO_PRINT,
        paymentStatus: PaymentStatus.PAID,
      } as Partial<Order>,
    };
  }

  if (order.orderStatus === OrderStatus.READY_TO_PRINT) {
    return {
      helper: 'Start the printing or finishing work now.',
      label: 'Start Printing',
      updates: { orderStatus: OrderStatus.PRINTING } as Partial<Order>,
    };
  }

  if (order.orderStatus === OrderStatus.PRINTING) {
    return {
      helper: 'The order is finished and ready to be claimed.',
      label: 'Ready for Pickup',
      updates: { orderStatus: OrderStatus.READY_FOR_PICKUP } as Partial<Order>,
    };
  }

  if (order.orderStatus === OrderStatus.READY_FOR_PICKUP) {
    return {
      helper: 'Close the job after the customer receives it.',
      label: 'Complete Order',
      updates: { orderStatus: OrderStatus.COMPLETED } as Partial<Order>,
    };
  }

  return null;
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

export const AdminDashboard = () => {
  const { appMode, orders, refreshOrders, updateOrder } = useApp();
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

  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [branches, setBranches] = useState<BranchRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOption[]>([]);
  const [printOptions, setPrintOptions] = useState<CatalogOption[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  const [paymentMethodForm, setPaymentMethodForm] = useState<PaymentMethodForm>({
    accountName: '',
    accountNumber: '',
    code: '',
    detailsJson: '{}',
    instructions: '',
    label: '',
    qrPayload: '',
  });
  const [branchForm, setBranchForm] = useState<BranchForm>({
    address: '',
    contactNumber: '',
    email: '',
    metadataJson: '{}',
    name: '',
    slug: '',
  });
  const [optionForm, setOptionForm] = useState<OptionForm>({
    code: '',
    description: '',
    groupCode: 'paper_size',
    label: '',
    metadataJson: '{}',
    pricingJson: '{}',
  });
  const [editingPaymentMethodId, setEditingPaymentMethodId] = useState('');
  const [editingBranchId, setEditingBranchId] = useState('');
  const [editingOptionId, setEditingOptionId] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [assetPreviewUrl, setAssetPreviewUrl] = useState('');
  const [documentError, setDocumentError] = useState('');
  const [isResolvingDocument, setIsResolvingDocument] = useState(false);
  const [previewDocumentId, setPreviewDocumentId] = useState('');

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId],
  );

  useEffect(() => {
    if (selectedOrder) {
      setOrderNotes(selectedOrder.adminNotes ?? '');
    }
  }, [selectedOrder]);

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
    if (appMode === 'supabase') {
      void loadAdminData();
    }
  }, [appMode]);

  async function loadAdminData() {
    if (!supabase || !isSupabaseConfigured) return;
    setIsLoading(true);
    setError('');
    try {
      const [customerRows, paymentRows, auditRows, branchRows, paymentMethodRows, optionRows] =
        await Promise.all([
          supabase.from('admin_customer_overview').select('*').order('last_order_at', { ascending: false }),
          supabase.from('admin_payment_overview').select('*').order('created_at', { ascending: false }),
          supabase.from('admin_audit_overview').select('*').order('created_at', { ascending: false }).limit(50),
          supabase.from('branches').select('*').order('name', { ascending: true }),
          supabase.from('payment_methods').select('*').order('sort_order', { ascending: true }),
          supabase.from('print_option_values').select('*').order('sort_order', { ascending: true }),
        ]);

      await refreshOrders();

      if (
        customerRows.error ||
        paymentRows.error ||
        auditRows.error ||
        branchRows.error ||
        paymentMethodRows.error ||
        optionRows.error
      ) {
        throw new Error(
          customerRows.error?.message ||
            paymentRows.error?.message ||
            auditRows.error?.message ||
            branchRows.error?.message ||
            paymentMethodRows.error?.message ||
            optionRows.error?.message ||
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
      setAuditLogs(
        (auditRows.data ?? []).map((row: any) => ({
          action: row.action,
          adminDisplayName: row.admin_display_name ?? undefined,
          adminUsername: row.admin_username ?? undefined,
          createdAt: row.created_at,
          details: row.details ?? undefined,
          entityId: row.entity_id ?? '',
          entityType: row.entity_type ?? '',
          id: row.id,
        })),
      );
      setBranches(
        (branchRows.data ?? []).map((row: any) => ({
          address: row.address ?? undefined,
          contactNumber: row.contact_number ?? undefined,
          email: row.email ?? undefined,
          id: row.id,
          isActive: Boolean(row.is_active),
          isDefault: Boolean(row.is_default),
          metadata: row.metadata ?? {},
          name: row.name,
          slug: row.slug,
        })),
      );
      setPaymentMethods((paymentMethodRows.data ?? []).map(mapPaymentMethodRow));
      setPrintOptions((optionRows.data ?? []).map(mapCatalogOptionRow));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load admin data.');
    } finally {
      setIsLoading(false);
    }
  }

  const filteredOrders = orders.filter((order) => {
    const keyword = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !keyword ||
      order.customerName.toLowerCase().includes(keyword) ||
      order.referenceNumber.toLowerCase().includes(keyword) ||
      (order.customerEmail || '').toLowerCase().includes(keyword);
    const matchesStatus = orderFilter === 'all' || order.orderStatus === orderFilter;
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

  useEffect(() => {
    setAssetPreviewUrl('');
    setDocumentError('');
    setPreviewDocumentId('');

    const initialPreviewableDocument = selectedOrderDocuments.find((document) =>
      isPreviewableAsset(document.asset),
    );

    if (initialPreviewableDocument) {
      void handlePreviewDocument(initialPreviewableDocument);
    }
  }, [selectedOrderId, selectedOrderDocuments]);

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
        details: parseJsonObject(paymentMethodForm.detailsJson),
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
      setPaymentMethodForm({
        accountName: '',
        accountNumber: '',
        code: '',
        detailsJson: '{}',
        instructions: '',
        label: '',
        qrPayload: '',
      });
      await loadAdminData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save payment method.');
    } finally {
      setIsSaving(false);
    }
  }

  async function saveBranch() {
    if (!supabase) return;
    setIsSaving(true);
    try {
      const payload = {
        address: branchForm.address || null,
        contact_number: branchForm.contactNumber || null,
        email: branchForm.email || null,
        metadata: parseJsonObject(branchForm.metadataJson),
        name: branchForm.name.trim(),
        slug: branchForm.slug.trim(),
      };
      const query = editingBranchId
        ? supabase.from('branches').update(payload).eq('id', editingBranchId)
        : supabase.from('branches').insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setFeedback('Branch saved.');
      setEditingBranchId('');
      setBranchForm({
        address: '',
        contactNumber: '',
        email: '',
        metadataJson: '{}',
        name: '',
        slug: '',
      });
      await loadAdminData();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save branch.');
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
        description: optionForm.description || null,
        group_code: optionForm.groupCode,
        label: optionForm.label.trim(),
        metadata: parseJsonObject(optionForm.metadataJson),
        pricing: parseJsonObject(optionForm.pricingJson),
      };
      const query = editingOptionId
        ? supabase.from('print_option_values').update(payload).eq('id', editingOptionId)
        : supabase.from('print_option_values').insert(payload);
      const { error: saveError } = await query;
      if (saveError) throw saveError;
      setFeedback('Print option saved.');
      setEditingOptionId('');
      setOptionForm({
        code: '',
        description: '',
        groupCode: optionGroupFilter,
        label: '',
        metadataJson: '{}',
        pricingJson: '{}',
      });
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
      setAssetPreviewUrl(url);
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
    <div className="ui-interaction-page space-y-6 pb-10 sm:space-y-8 sm:pb-14">
      <section className="rounded-[1.75rem] border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-4 py-5 text-white shadow-xl shadow-indigo-950/10 sm:rounded-[2rem] sm:px-8 sm:py-7">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-bold uppercase tracking-[0.4em] text-indigo-200">
              {APP_NAME} Admin
            </p>
            <div className="space-y-2">
              <h1 className="text-2xl font-black tracking-tight sm:text-4xl">
                Operations, documents, and settings in one workspace
              </h1>
              <p className="max-w-2xl text-sm leading-6 text-slate-200 sm:text-base">
                Manage the full print queue, review uploaded files, verify payments, and keep your
                shop configuration synced from Supabase without the cramped two-panel view.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-slate-100">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-indigo-200">
                Current Focus
              </p>
              <p className="mt-1 font-semibold">
                {activeTab === 'orders' && 'Order desk and uploaded documents'}
                {activeTab === 'queue' && 'Production queue grouping'}
                {activeTab === 'payments' && 'Payment verification'}
                {activeTab === 'customers' && 'Customer access management'}
                {activeTab === 'settings' && 'Shop configuration'}
                {activeTab === 'audit' && 'Audit trail review'}
              </p>
            </div>
            <button
              onClick={() => void loadAdminData()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-indigo-50 sm:px-5 sm:py-3"
            >
              <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
              Refresh Data
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-4 2xl:grid-cols-4">
        <MiniStat label="Orders" value={String(orders.length)} />
        <MiniStat label="Pending Payments" value={String(pendingPaymentsCount)} />
        <MiniStat label="Customers" value={String(customers.length)} />
        <MiniStat label="Audit Logs" value={String(auditLogs.length)} />
      </div>

      {appMode !== 'supabase' && (
        <Banner
          tone="amber"
          text="Supabase is not configured. Admin data and document access only work with the live backend."
        />
      )}
      {error && <Banner tone="red" text={error} />}
      {feedback && <Banner tone="green" text={feedback} />}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[250px_minmax(0,1fr)] xl:gap-6">
        <aside className="rounded-[1.75rem] border border-slate-200 bg-white p-3 shadow-sm shadow-slate-100 sm:p-4 xl:sticky xl:top-24 xl:h-fit">
          <div className="space-y-3 sm:space-y-4">
            {tabGroups.map((group) => (
              <div key={group.label} className="space-y-2">
                <p className="px-2 text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400">
                  {group.label}
                </p>
                <div className="space-y-1.5">
                  {group.tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        'flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition sm:rounded-2xl sm:px-4 sm:py-3',
                        activeTab === tab.id
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200/60'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <tab.icon className="h-5 w-5" />
                        <span className="text-sm font-bold">{tab.label}</span>
                      </span>
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-1 text-[10px] font-black uppercase',
                          activeTab === tab.id
                            ? 'bg-white/15 text-white'
                            : 'bg-slate-100 text-slate-500',
                        )}
                      >
                        {tab.id === 'orders' && orders.length}
                        {tab.id === 'queue' &&
                          orders.filter((order) => order.orderStatus !== OrderStatus.COMPLETED).length}
                        {tab.id === 'payments' && pendingPaymentsCount}
                        {tab.id === 'customers' && customers.length}
                        {tab.id === 'settings' && paymentMethods.length + branches.length}
                        {tab.id === 'audit' && auditLogs.length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="min-w-0 space-y-6">
          {activeTab === 'orders' && (
            <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,0.95fr)_minmax(360px,0.85fr)]">
              <section className="min-w-0 space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem]">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                      Orders Desk
                    </p>
                    <h2 className="mt-2 text-2xl font-black text-slate-950">Review incoming jobs</h2>
                    <p className="mt-2 text-sm text-slate-500">
                      Search the queue, open a job, and move directly into status or payment review.
                    </p>
                  </div>
                  <div className="w-full max-w-xl">
                    <SearchBox
                      value={orderSearch}
                      onChange={setOrderSearch}
                      placeholder="Search by customer, reference, or email"
                    />
                  </div>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {['all', ...orderStatuses].map((status) => (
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
                  <div className="space-y-4">
                    {filteredOrders.map((order) => (
                      <button
                        key={order.id}
                        onClick={() => setSelectedOrderId(order.id)}
                        className={cn(
                          'w-full rounded-[1.75rem] border p-5 text-left shadow-sm transition',
                          selectedOrderId === order.id
                            ? 'border-indigo-200 bg-indigo-50/60 shadow-indigo-100'
                            : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50',
                        )}
                      >
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="space-y-2">
                            <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                              {order.referenceNumber}
                            </p>
                            <div>
                              <h3 className="text-xl font-black text-slate-950">{order.customerName}</h3>
                              <p className="text-sm text-slate-500">
                                {order.customerEmail || order.customerContact || 'No contact details'}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-indigo-600 ring-1 ring-indigo-100">
                              Queue #{order.queueNumber}
                            </span>
                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                              {order.orderStatus}
                            </span>
                            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                              {order.paymentStatus}
                            </span>
                          </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4">
                          <div className="rounded-2xl bg-slate-50 px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Amount
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {formatCurrency(order.estimatedTotal)}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-slate-50 px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Submission
                            </p>
                            <p className="mt-1 font-black text-slate-950">{order.submissionType}</p>
                          </div>
                          <div className="rounded-2xl bg-slate-50 px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Files
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {order.submissionFiles?.length ?? 0}
                            </p>
                          </div>
                          <div className="rounded-2xl bg-slate-50 px-4 py-3">
                            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                              Submitted
                            </p>
                            <p className="mt-1 font-black text-slate-950">
                              {new Date(order.submittedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-3">
                          <p className="text-sm text-slate-500">
                            {order.fileName || 'No file label saved for this order yet.'}
                          </p>
                          <span className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white">
                            <Eye className="h-4 w-4" />
                            Review Order
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem] 2xl:sticky 2xl:top-24 2xl:h-fit">
                {selectedOrder ? (
                  <>
                    <div className="flex flex-col gap-4 border-b border-slate-100 pb-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                            Active Order
                          </p>
                          <h2 className="mt-2 text-2xl font-black text-slate-950">
                            {selectedOrder.customerName}
                          </h2>
                          <p className="mt-2 text-sm text-slate-500">
                            {selectedOrder.referenceNumber} • Queue #{selectedOrder.queueNumber}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
                            {selectedOrder.orderStatus}
                          </span>
                          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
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
                            return (
                              <div
                                key={documentRecord.id}
                                className={cn(
                                  'rounded-[1.5rem] border bg-white p-4 shadow-sm',
                                  previewDocumentId === documentRecord.id
                                    ? 'border-indigo-200 shadow-indigo-100'
                                    : 'border-slate-200',
                                )}
                              >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                  <div className="flex items-start gap-3">
                                    <div className="rounded-2xl bg-indigo-50 p-3 text-indigo-600">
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
                                        <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-amber-700">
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
                                          ? 'bg-indigo-600 text-white hover:bg-indigo-700'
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
                                          ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-600'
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
                                            ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-600'
                                            : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400',
                                        )}
                                      >
                                        Download
                                      </button>
                                    )}
                                    <button
                                      disabled={!canPreviewDocument}
                                        onClick={() => void handlePrintDocument(documentRecord)}
                                        title={
                                          canPreviewDocument
                                            ? 'Print this previewable document'
                                            : 'Print is available after the real file has been uploaded to storage.'
                                        }
                                        className={cn(
                                          'rounded-xl border px-3 py-2 text-xs font-bold transition',
                                          canPreviewDocument
                                            ? 'border-slate-200 bg-white text-slate-700 hover:border-indigo-200 hover:text-indigo-600'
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
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                              >
                                <ExternalLink className="h-4 w-4" />
                                Open in New Tab
                              </button>
                              {activePreviewDocument.kind !== 'submission_link' && (
                                <button
                                  onClick={() => void handleDownloadDocument(activePreviewDocument)}
                                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                                >
                                  <Download className="h-4 w-4" />
                                  Download
                                </button>
                              )}
                              <button
                                onClick={() => void handlePrintDocument(activePreviewDocument)}
                                className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
                              >
                                Print Now
                              </button>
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
                          {orderStatuses.map((status) => (
                            <FilterChip
                              key={status}
                              active={selectedOrder.orderStatus === status}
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
                        className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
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
            </div>
          )}

          {activeTab === 'queue' && (
            <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">Queue</p>
                <h2 className="mt-2 text-2xl font-black text-slate-950">Production pipeline</h2>
                <p className="mt-2 text-sm text-slate-500">
                  This board now works as a stage-based workflow. Use the primary action on each
                  card to move the order into the next column.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-4">
                {queueColumns.map((column) => {
                  const columnOrders = orders.filter((order) => column.statuses.includes(order.orderStatus));
                  return (
                    <div
                      key={column.label}
                      className="space-y-3 rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-3 sm:space-y-4 sm:rounded-[1.75rem] sm:p-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <h3 className="text-lg font-black text-slate-950">{column.label}</h3>
                          <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                            {columnOrders.length}
                          </span>
                        </div>
                        <p className="text-sm leading-6 text-slate-500">{column.description}</p>
                      </div>

                      {columnOrders.length > 0 ? (
                        <div className="space-y-3">
                          {columnOrders.map((order) => {
                            const queueAction = getQueueAction(order);
                            return (
                              <div
                                key={order.id}
                                className="rounded-[1.25rem] border border-slate-200 bg-white p-3 shadow-sm sm:rounded-[1.5rem] sm:p-4"
                              >
                                <div className="flex items-start justify-between gap-3">
                                  <div>
                                    <p className="text-sm font-black text-slate-950">{order.customerName}</p>
                                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                                      {order.referenceNumber}
                                    </p>
                                  </div>
                                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-700">
                                    {order.orderStatus}
                                  </span>
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2">
                                  <div className="rounded-xl bg-slate-50 px-3 py-2">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                      Queue
                                    </p>
                                    <p className="mt-1 text-sm font-black text-slate-950">
                                      #{order.queueNumber}
                                    </p>
                                  </div>
                                  <div className="rounded-xl bg-slate-50 px-3 py-2">
                                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                                      Payment
                                    </p>
                                    <p className="mt-1 text-sm font-black text-slate-950">
                                      {order.paymentStatus}
                                    </p>
                                  </div>
                                </div>

                                <p className="mt-3 text-sm text-slate-500">
                                  {order.fileName || 'Document details not available'}
                                </p>

                                {queueAction && (
                                  <div className="mt-3 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-3">
                                    <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                                      Next Step
                                    </p>
                                    <p className="mt-1 text-sm text-slate-600">{queueAction.helper}</p>
                                  </div>
                                )}

                                <div className="mt-4 flex flex-wrap gap-2">
                                  {queueAction && (
                                    <button
                                      onClick={() => void saveOrder(order.id, queueAction.updates)}
                                      disabled={isSaving}
                                      className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-bold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                      {queueAction.label}
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setSelectedOrderId(order.id);
                                      setActiveTab('orders');
                                    }}
                                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                                  >
                                    Open Order
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
                          {column.emptyState}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'payments' && (
            <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem]">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                    Payments
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-slate-950">Verification queue</h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Open the related order to review payment proof and customer documents together.
                  </p>
                </div>
                <div className="w-full max-w-xl">
                  <SearchBox
                    value={paymentSearch}
                    onChange={setPaymentSearch}
                    placeholder="Search by customer or reference"
                  />
                </div>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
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
                    className="space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-400">
                          {payment.referenceNumber}
                        </p>
                        <h3 className="mt-2 text-lg font-black text-slate-950">{payment.customerName}</h3>
                        <p className="mt-1 text-sm text-slate-500">{payment.paymentMethodLabel}</p>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-[10px] font-black uppercase text-slate-700 ring-1 ring-slate-200">
                        {formatCode(payment.statusCode)}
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

                    <p className="text-sm text-slate-500">
                      {payment.proofUrl &&
                      (payment.proofUrl.includes('/') ||
                        payment.proofUrl.startsWith('http://') ||
                        payment.proofUrl.startsWith('https://'))
                        ? 'Payment proof is attached on the related order.'
                        : 'No uploaded proof was saved for this payment yet.'}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setSelectedOrderId(payment.orderId);
                          setActiveTab('orders');
                        }}
                        className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        Open Order
                      </button>
                      <button
                        onClick={() => {
                          setSelectedOrderId(payment.orderId);
                          void saveOrder(payment.orderId, { paymentStatus: PaymentStatus.PAID });
                        }}
                        className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700"
                      >
                        Mark Paid
                      </button>
                      <button
                        onClick={() => {
                          setSelectedOrderId(payment.orderId);
                          void saveOrder(payment.orderId, { paymentStatus: PaymentStatus.REJECTED });
                        }}
                        className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'customers' && (
            <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem]">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                    Customers
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-slate-950">Account management</h2>
                  <p className="mt-2 text-sm text-slate-500">
                    Review activity, spending, and access state without crowding every record into a
                    narrow list.
                  </p>
                </div>
                <div className="w-full max-w-xl">
                  <SearchBox
                    value={customerSearch}
                    onChange={setCustomerSearch}
                    placeholder="Search by name, email, or contact"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
                {filteredCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="space-y-4 rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5"
                  >
                    <div>
                      <h3 className="text-lg font-black text-slate-950">{customer.name}</h3>
                      <p className="mt-1 text-sm text-slate-500">{customer.email || 'No email saved'}</p>
                      <p className="text-sm text-slate-500">
                        {customer.contact || 'No contact number'}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Orders
                        </p>
                        <p className="mt-1 font-black text-slate-950">{customer.totalOrders}</p>
                      </div>
                      <div className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                          Spent
                        </p>
                        <p className="mt-1 font-black text-slate-950">
                          {formatCurrency(customer.totalSpent)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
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
                          'rounded-xl px-4 py-2 text-sm font-bold text-white',
                          customer.isActive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700',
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
            <section className="space-y-5 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-6 sm:p-6 sm:rounded-[2rem]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                  Settings
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-950">Shop configuration</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Payment methods, branches, and print catalog entries are grouped into separate
                  cards so admins can edit without the long cramped form stack.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,0.95fr)_minmax(400px,0.85fr)]">
                <div className="space-y-6">
                  <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-950">Payment Methods</h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Configure cash, GCash, bank transfer, and related instructions.
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                        {paymentMethods.length}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                      {paymentMethods.map((method) => (
                        <div key={method.id} className="rounded-[1.5rem] border border-slate-200 bg-white p-4">
                          <p className="font-black text-slate-950">{method.label}</p>
                          <p className="mt-1 text-sm text-slate-500">{method.code}</p>
                          <p className="mt-3 text-sm text-slate-500">
                            {method.instructions || 'No instructions saved yet.'}
                          </p>
                          <button
                            onClick={() => {
                              setEditingPaymentMethodId(method.id);
                              setPaymentMethodForm({
                                accountName: method.accountName ?? '',
                                accountNumber: method.accountNumber ?? '',
                                code: method.code,
                                detailsJson: prettyJson(method.details ?? {}),
                                instructions: method.instructions ?? '',
                                label: method.label,
                                qrPayload: method.qrPayload ?? '',
                              });
                            }}
                            className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                          >
                            Edit Payment Method
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-950">Branches</h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Keep your pickup location records and branch contact details updated.
                        </p>
                      </div>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-slate-700 ring-1 ring-slate-200">
                        {branches.length}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                      {branches.map((branch) => (
                        <div key={branch.id} className="rounded-[1.5rem] border border-slate-200 bg-white p-4">
                          <p className="font-black text-slate-950">{branch.name}</p>
                          <p className="mt-1 text-sm text-slate-500">{branch.slug}</p>
                          <p className="mt-3 text-sm text-slate-500">
                            {branch.address || 'No address saved yet.'}
                          </p>
                          <button
                            onClick={() => {
                              setEditingBranchId(branch.id);
                              setBranchForm({
                                address: branch.address ?? '',
                                contactNumber: branch.contactNumber ?? '',
                                email: branch.email ?? '',
                                metadataJson: prettyJson(branch.metadata ?? {}),
                                name: branch.name,
                                slug: branch.slug,
                              });
                            }}
                            className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                          >
                            Edit Branch
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
                      <div>
                        <h3 className="text-lg font-black text-slate-950">Print Catalog</h3>
                        <p className="mt-1 text-sm text-slate-500">
                          Choose a group and edit the active pricing or metadata entries below.
                        </p>
                      </div>
                      <label className="space-y-2 text-sm font-bold text-slate-700">
                        <span>Option Group</span>
                        <select
                          value={optionGroupFilter}
                          onChange={(event) => {
                            setOptionGroupFilter(event.target.value as CatalogOption['groupCode']);
                            setOptionForm((prev) => ({
                              ...prev,
                              groupCode: event.target.value as CatalogOption['groupCode'],
                            }));
                          }}
                          className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                        >
                          {optionGroups.map((group) => (
                            <option key={group.code} value={group.code}>
                              {group.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 xl:grid-cols-2">
                      {filteredOptions.map((option) => (
                        <div key={option.id} className="rounded-[1.5rem] border border-slate-200 bg-white p-4">
                          <p className="font-black text-slate-950">{option.label}</p>
                          <p className="mt-1 text-sm text-slate-500">{option.code}</p>
                          <p className="mt-3 text-sm text-slate-500">
                            {option.description || 'No description saved yet.'}
                          </p>
                          <button
                            onClick={() => {
                              setEditingOptionId(option.id);
                              setOptionForm({
                                code: option.code,
                                description: option.description ?? '',
                                groupCode: option.groupCode,
                                label: option.label,
                                metadataJson: prettyJson(option.metadata ?? {}),
                                pricingJson: prettyJson(option.pricing ?? {}),
                              });
                            }}
                            className="mt-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 hover:border-indigo-200 hover:text-indigo-600"
                          >
                            Edit Option
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                    <h3 className="text-lg font-black text-slate-950">
                      {editingPaymentMethodId ? 'Edit Payment Method' : 'Add Payment Method'}
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3">
                      <input value={paymentMethodForm.code} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, code: event.target.value }))} placeholder="Payment code" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.label} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, label: event.target.value }))} placeholder="Payment label" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.instructions} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, instructions: event.target.value }))} placeholder="Payment instructions" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.accountName} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, accountName: event.target.value }))} placeholder="Account name" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.accountNumber} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, accountNumber: event.target.value }))} placeholder="Account number" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={paymentMethodForm.qrPayload} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, qrPayload: event.target.value }))} placeholder="QR payload" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <textarea value={paymentMethodForm.detailsJson} onChange={(event) => setPaymentMethodForm((prev) => ({ ...prev, detailsJson: event.target.value }))} placeholder="Payment details JSON" className="h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm" />
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => void savePaymentMethod()} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">Save Payment Method</button>
                        {editingPaymentMethodId && (
                          <button
                            onClick={() => {
                              setEditingPaymentMethodId('');
                              setPaymentMethodForm({
                                accountName: '',
                                accountNumber: '',
                                code: '',
                                detailsJson: '{}',
                                instructions: '',
                                label: '',
                                qrPayload: '',
                              });
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700"
                          >
                            Clear Editor
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                    <h3 className="text-lg font-black text-slate-950">
                      {editingBranchId ? 'Edit Branch' : 'Add Branch'}
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3">
                      <input value={branchForm.slug} onChange={(event) => setBranchForm((prev) => ({ ...prev, slug: event.target.value }))} placeholder="Branch slug" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={branchForm.name} onChange={(event) => setBranchForm((prev) => ({ ...prev, name: event.target.value }))} placeholder="Branch name" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={branchForm.address} onChange={(event) => setBranchForm((prev) => ({ ...prev, address: event.target.value }))} placeholder="Branch address" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={branchForm.contactNumber} onChange={(event) => setBranchForm((prev) => ({ ...prev, contactNumber: event.target.value }))} placeholder="Branch contact number" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={branchForm.email} onChange={(event) => setBranchForm((prev) => ({ ...prev, email: event.target.value }))} placeholder="Branch email" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <textarea value={branchForm.metadataJson} onChange={(event) => setBranchForm((prev) => ({ ...prev, metadataJson: event.target.value }))} placeholder="Branch metadata JSON" className="h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm" />
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => void saveBranch()} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">Save Branch</button>
                        {editingBranchId && (
                          <button
                            onClick={() => {
                              setEditingBranchId('');
                              setBranchForm({
                                address: '',
                                contactNumber: '',
                                email: '',
                                metadataJson: '{}',
                                name: '',
                                slug: '',
                              });
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700"
                          >
                            Clear Editor
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-4 sm:rounded-[1.75rem] sm:p-5">
                    <h3 className="text-lg font-black text-slate-950">
                      {editingOptionId ? 'Edit Print Option' : 'Add Print Option'}
                    </h3>
                    <div className="mt-4 grid grid-cols-1 gap-3">
                      <input value={optionForm.code} onChange={(event) => setOptionForm((prev) => ({ ...prev, code: event.target.value }))} placeholder="Option code" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={optionForm.label} onChange={(event) => setOptionForm((prev) => ({ ...prev, label: event.target.value }))} placeholder="Option label" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <input value={optionForm.description} onChange={(event) => setOptionForm((prev) => ({ ...prev, description: event.target.value }))} placeholder="Option description" className="rounded-2xl border border-slate-200 bg-white px-4 py-3" />
                      <textarea value={optionForm.pricingJson} onChange={(event) => setOptionForm((prev) => ({ ...prev, pricingJson: event.target.value }))} placeholder="Pricing JSON" className="h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm" />
                      <textarea value={optionForm.metadataJson} onChange={(event) => setOptionForm((prev) => ({ ...prev, metadataJson: event.target.value }))} placeholder="Option metadata JSON" className="h-28 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm" />
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => void saveOption()} className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700">Save Option</button>
                        {editingOptionId && (
                          <button
                            onClick={() => {
                              setEditingOptionId('');
                              setOptionForm({
                                code: '',
                                description: '',
                                groupCode: optionGroupFilter,
                                label: '',
                                metadataJson: '{}',
                                pricingJson: '{}',
                              });
                            }}
                            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700"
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
            <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-4 shadow-sm shadow-slate-100 sm:space-y-5 sm:p-6 sm:rounded-[2rem]">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.3em] text-indigo-500">
                  Audit Trail
                </p>
                <h2 className="mt-2 text-2xl font-black text-slate-950">Recent admin activity</h2>
                <p className="mt-2 text-sm text-slate-500">
                  Monitor who changed orders, payment states, and configuration values.
                </p>
              </div>

              <div className="space-y-4">
                {auditLogs.map((log) => {
                  const summary = getAuditSummary(log);
                  return (
                    <div
                      key={log.id}
                      className="rounded-[1.75rem] border border-slate-200 bg-slate-50/80 p-5"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-3">
                          <div className="flex flex-wrap gap-2">
                            <span className="rounded-full bg-white px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-600 ring-1 ring-slate-200">
                              {formatCode(log.entityType)}
                            </span>
                            <span className="rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-700">
                              {formatCode(log.action)}
                            </span>
                          </div>
                          <div>
                            <h3 className="text-lg font-black text-slate-950">{summary.title}</h3>
                            <p className="mt-2 text-sm leading-6 text-slate-500">
                              {summary.description}
                            </p>
                          </div>
                          <p className="text-sm font-medium text-slate-600">
                            {log.adminDisplayName || 'Admin'}
                            {log.adminUsername ? ` (${log.adminUsername})` : ''}
                          </p>
                        </div>

                        <div className="text-sm font-medium text-slate-500">
                          {formatDateTime(log.createdAt)}
                        </div>
                      </div>

                      {(summary.highlights.length > 0 || (log.entityId && log.entityId !== 'n/a')) && (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {summary.highlights.map((highlight, index) => (
                            <span
                              key={`${log.id}-highlight-${index}`}
                              className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200"
                            >
                              {highlight}
                            </span>
                          ))}
                          {log.entityId && log.entityId !== 'n/a' && (
                            <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-500 ring-1 ring-slate-200">
                              Record {log.entityId.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
