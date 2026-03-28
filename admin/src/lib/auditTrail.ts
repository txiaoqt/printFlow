import {
  ORDER_STATUS_CODE_TO_LABEL,
  PAYMENT_STATUS_CODE_TO_LABEL,
  SUBMISSION_TYPE_CODE_TO_LABEL,
  USER_TYPE_CODE_TO_LABEL,
} from '@shared/constants';
import { AdminAuditLog } from '@shared/types';
import { formatCurrency } from '@shared/utils';

export interface AuditChange {
  after: string;
  before: string;
  label: string;
}

export interface AuditTrailEntry {
  actionLabel: string;
  actorLabel: string;
  changes: AuditChange[];
  emptyStateLabel: string;
  entityLabel: string;
  summaryLabel: string;
  subjectLabel: string;
  timestampLabel: string;
}

const HIDDEN_FIELDS = new Set([
  'admin_account_id',
  'auth_user_id',
  'created_at',
  'details',
  'id',
  'metadata',
  'profile_id',
  'pricing',
  'updated_at',
  'qr_payload',
]);

const FIELD_LABELS: Record<string, string> = {
  account_name: 'Account name',
  account_number: 'Account number',
  action: 'Action',
  admin_notes: 'Admin notes',
  branch_id: 'Branch',
  color_mode_code: 'Color mode',
  completed_at: 'Completed at',
  contact_number: 'Contact number',
  copies: 'Copies',
  customer_contact: 'Contact number',
  customer_email: 'Email',
  customer_name: 'Customer name',
  description: 'Description',
  display_name: 'Display name',
  email: 'Email',
  estimated_total: 'Estimated total',
  finishing_code: 'Finishing',
  full_name: 'Full name',
  group_code: 'Option group',
  is_active: 'Active',
  instructions: 'Instructions',
  label: 'Label',
  notes: 'Notes',
  order_status_code: 'Order status',
  orientation_code: 'Orientation',
  page_count: 'Page count',
  pages_per_sheet: 'Pages per sheet',
  paper_size_code: 'Paper size',
  payment_method_code: 'Payment method',
  payment_method_label: 'Payment method',
  payment_status_code: 'Payment status',
  print_side_code: 'Print side',
  reference_number: 'Reference number',
  role: 'Role',
  status_code: 'Status',
  submission_label: 'Submission',
  submission_link: 'Submission link',
  submission_note: 'Submission note',
  submission_type_code: 'Submission type',
  user_type_code: 'User type',
  visible_to_customer: 'Visible to customer',
};

export function buildAuditTrailEntry(log: AdminAuditLog): AuditTrailEntry {
  const before = extractSnapshot(log.details, 'before');
  const after = extractSnapshot(log.details, 'after');
  const entityLabel = getEntityLabel(log.entityType);
  const actorLabel = normalizeAdminLabel(log.adminDisplayName || log.adminUsername);
  const subjectLabel = getSubjectLabel(log.entityType, before, after, log.entityId);
  const actionLabel = getActionLabel(log.action, before, after);
  const changes = getChanges(log.entityType, before, after);
  const summaryLabel = buildSummary(actionLabel, changes);

  return {
    actionLabel,
    actorLabel,
    changes,
    emptyStateLabel:
      actionLabel === 'Signed in' || actionLabel === 'Signed out'
        ? actionLabel
        : 'No visible field changes were recorded.',
    entityLabel,
    summaryLabel,
    subjectLabel,
    timestampLabel: new Date(log.createdAt).toLocaleString(),
  };
}

function buildSummary(actionLabel: string, changes: AuditChange[]) {
  if (actionLabel === 'Signed in' || actionLabel === 'Signed out') {
    return actionLabel;
  }

  if (changes.length === 0) {
    return 'No visible field changes';
  }

  const highlightedChanges = changes
    .slice(0, 2)
    .map((change) => `${change.label}: ${change.before} -> ${change.after}`);

  return changes.length > 2
    ? `${highlightedChanges.join(' | ')} and ${changes.length - 2} more change${changes.length - 2 === 1 ? '' : 's'}`
    : highlightedChanges.join(' | ');
}

function getActionLabel(action: string, before?: Record<string, unknown>, after?: Record<string, unknown>) {
  if (action === 'sign_in') return 'Signed in';
  if (action === 'sign_out') return 'Signed out';
  if (action === 'insert') return 'Created';
  if (action === 'delete') return 'Deleted';

  if (action === 'update') {
    return 'Updated';
  }

  return capitalizeWords(action);
}

function getEntityLabel(entityType: string) {
  switch (entityType) {
    case 'admin_accounts':
      return 'Admin account';
    case 'branches':
      return 'Branch';
    case 'order_status_history':
      return 'Status history';
    case 'payment_methods':
      return 'Payment method';
    case 'payments':
      return 'Payment';
    case 'print_option_values':
      return 'Print option';
    case 'print_orders':
      return 'Order';
    case 'profiles':
      return 'Customer';
    default:
      return capitalizeWords(entityType.replace(/_/g, ' '));
  }
}

function getSubjectLabel(
  entityType: string,
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
  fallback?: string,
) {
  const subjectCandidates: Record<string, string[]> = {
    admin_accounts: ['display_name', 'username', 'email'],
    branches: ['name', 'slug'],
    payment_methods: ['label', 'code'],
    payments: ['customer_name', 'reference_number'],
    print_option_values: ['label', 'code'],
    print_orders: ['customer_name', 'reference_number'],
    profiles: ['full_name', 'email'],
  };

  const fields = subjectCandidates[entityType] ?? ['label', 'name', 'code', 'customer_name', 'full_name'];
  for (const field of fields) {
    const value = pickFieldValue(before, after, field);
    if (typeof value === 'string' && value.trim()) {
      return formatSubjectValue(entityType, field, value);
    }
  }

  return getFallbackSubjectLabel(entityType, fallback);
}

function getChanges(
  entityType: string,
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
) {
  const relevantFields = getRelevantFields(entityType, before, after);
  const changes: AuditChange[] = [];

  for (const field of relevantFields) {
    const beforeValue = normalizeValue(field, before?.[field]);
    const afterValue = normalizeValue(field, after?.[field]);

    if (beforeValue === afterValue) {
      continue;
    }

    if (!beforeValue && !afterValue) {
      continue;
    }

    const label = FIELD_LABELS[field] ?? capitalizeWords(field.replace(/_/g, ' '));
    changes.push({
      after: afterValue || 'Empty',
      before: beforeValue || 'Empty',
      label,
    });
  }

  return changes;
}

function getRelevantFields(
  entityType: string,
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
) {
  const baseFields = new Set<string>([
    ...(before ? Object.keys(before) : []),
    ...(after ? Object.keys(after) : []),
  ]);

  const orderedFieldsByEntity: Record<string, string[]> = {
    admin_accounts: ['display_name', 'username', 'email', 'role', 'is_active'],
    branches: ['name', 'slug', 'address', 'contact_number', 'email', 'is_active', 'is_default'],
    payment_methods: ['label', 'code', 'instructions', 'account_name', 'account_number', 'is_active', 'is_default', 'is_online'],
    payments: ['status_code', 'amount', 'method_code', 'reference_code', 'notes', 'verified_by_name'],
    print_option_values: ['label', 'code', 'description', 'group_code', 'is_active', 'is_default', 'sort_order'],
    print_orders: [
      'customer_name',
      'customer_email',
      'customer_contact',
      'reference_number',
      'order_status_code',
      'payment_status_code',
      'payment_method_code',
      'submission_type_code',
      'paper_size_code',
      'color_mode_code',
      'print_side_code',
      'orientation_code',
      'finishing_code',
      'estimated_total',
      'page_count',
      'copies',
      'pages_per_sheet',
      'admin_notes',
    ],
    profiles: ['full_name', 'email', 'contact_number', 'role', 'is_active'],
  };

  const ordered = orderedFieldsByEntity[entityType] ?? [];
  const visible = ordered.filter((field) => baseFields.has(field));
  const extras = Array.from(baseFields).filter((field) => !HIDDEN_FIELDS.has(field) && !ordered.includes(field));

  return [...visible, ...extras].filter((field) => !HIDDEN_FIELDS.has(field));
}

function normalizeValue(field: string, value: unknown) {
  if (value == null || value === '') {
    return '';
  }

  if (typeof value === 'boolean') {
    return value ? 'Yes' : 'No';
  }

  if (typeof value === 'number') {
    if (field.includes('total') || field.includes('amount') || field.includes('price')) {
      return formatCurrency(value);
    }

    return String(value);
  }

  if (typeof value === 'string') {
    if (field === 'order_status_code') return ORDER_STATUS_CODE_TO_LABEL[value] ?? formatCode(value);
    if (field === 'payment_status_code') return PAYMENT_STATUS_CODE_TO_LABEL[value] ?? formatCode(value);
    if (field === 'submission_type_code') return SUBMISSION_TYPE_CODE_TO_LABEL[value] ?? formatCode(value);
    if (field === 'user_type_code') return USER_TYPE_CODE_TO_LABEL[value] ?? formatCode(value);
    if (field === 'is_active') return value.toLowerCase() === 'true' ? 'Yes' : value.toLowerCase() === 'false' ? 'No' : value;
    if (field.includes('total') || field.includes('amount') || field.includes('price')) {
      const numeric = Number(value);
      if (!Number.isNaN(numeric)) {
        return formatCurrency(numeric);
      }
    }

    return formatCode(value);
  }

  if (Array.isArray(value)) {
    return `${value.length} item(s)`;
  }

  if (typeof value === 'object') {
    return '';
  }

  return String(value);
}

function formatSubjectValue(entityType: string, field: string, value: string) {
  const normalized = formatCode(value);

  if (entityType === 'print_orders' && field === 'reference_number') {
    return normalized;
  }

  if (entityType === 'profiles' && field === 'full_name') {
    return normalized;
  }

  return normalized;
}

function getFallbackSubjectLabel(entityType: string, fallback?: string) {
  switch (entityType) {
    case 'admin_accounts':
      return 'Admin account';
    case 'branches':
      return 'Branch';
    case 'payment_methods':
      return 'Payment method';
    case 'payments':
      return 'Payment';
    case 'print_option_values':
      return 'Print option';
    case 'print_orders':
      return 'Order';
    case 'profiles':
      return 'Customer';
    default:
      return fallback ? formatCode(fallback) : 'Record';
  }
}

function extractSnapshot(details: Record<string, unknown> | undefined, key: 'before' | 'after') {
  const snapshot = details?.[key];
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    return undefined;
  }

  return snapshot as Record<string, unknown>;
}

function pickFieldValue(
  before?: Record<string, unknown>,
  after?: Record<string, unknown>,
  field?: string,
) {
  if (!field) {
    return undefined;
  }

  const value = after?.[field] ?? before?.[field];
  return value;
}

function normalizeAdminLabel(value?: string) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return 'PrintFlow admin';
  }

  if (/superadmin/i.test(trimmed) || trimmed.toLowerCase() === 'prinflow superadmin') {
    return 'PrintFlow admin';
  }

  return trimmed;
}

function formatCode(value: string) {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (char) => char.toUpperCase());
}

function capitalizeWords(value: string) {
  return value
    .split(' ')
    .map((part) => part.replace(/^./, (char) => char.toUpperCase()))
    .join(' ');
}
