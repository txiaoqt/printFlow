export enum OrderStatus {
  SUBMITTED = 'Submitted',
  UNDER_REVIEW = 'Under Review',
  PENDING_PAYMENT = 'Pending Payment',
  PENDING_VERIFICATION = 'Pending Verification',
  READY_TO_PRINT = 'Ready to Print',
  PRINTING = 'Printing',
  READY_FOR_PICKUP = 'Ready for Pickup',
  COMPLETED = 'Completed',
  CANCELLED = 'Cancelled',
}

export enum PaymentStatus {
  UNPAID = 'Unpaid',
  PENDING_VERIFICATION = 'Pending Verification',
  PAID = 'Paid',
  REJECTED = 'Rejected',
}

export enum UserType {
  REGISTERED = 'Registered User',
  GUEST = 'Guest / Walk-in',
}

export enum SubmissionType {
  FILE = 'File Upload',
  IMAGE = 'Image Upload',
  LINK = 'Link Submission',
  NOTE = 'Other Submission Note',
}

export enum PaperSize {
  A4 = 'A4',
  SHORT = 'Short',
  LONG = 'Long',
  LETTER = 'Letter',
  LEGAL = 'Legal',
  A3 = 'A3',
}

export enum ColorMode {
  BW = 'Black and White',
  COLORED = 'Colored',
}

export enum PrintSide {
  SINGLE = 'Single-sided',
  DOUBLE = 'Back-to-back / double-sided',
}

export enum Orientation {
  PORTRAIT = 'Portrait',
  LANDSCAPE = 'Landscape',
}

export enum FinishingOption {
  STAPLE = 'Staple',
  BIND = 'Bind',
  LAMINATE = 'Laminate',
  NONE = 'None',
}

export type AppMode = 'supabase' | 'unconfigured';
export type LoginMode = 'admin' | 'customer';
export type SessionKind = 'admin' | 'customer';
export type UserRole = 'customer' | 'admin';

export interface OptionPricing {
  flat?: number;
  multiplier?: number;
  perCopy?: number;
  perPage?: number;
}

export interface CatalogOption {
  code: string;
  description?: string;
  groupCode:
    | 'paper_size'
    | 'color_mode'
    | 'print_side'
    | 'orientation'
    | 'finishing';
  id: string;
  isActive: boolean;
  isDefault?: boolean;
  label: string;
  metadata?: Record<string, unknown>;
  pricing?: OptionPricing;
  sortOrder: number;
}

export interface PaymentMethodOption {
  accountName?: string;
  accountNumber?: string;
  code: string;
  details?: Record<string, unknown>;
  id: string;
  instructions?: string;
  isDefault?: boolean;
  isOnline: boolean;
  isActive?: boolean;
  label: string;
  qrPayload?: string;
  sortOrder: number;
}

export interface CatalogData {
  colorModes: CatalogOption[];
  finishingOptions: CatalogOption[];
  orientations: CatalogOption[];
  paperSizes: CatalogOption[];
  paymentMethods: PaymentMethodOption[];
  printSides: CatalogOption[];
}

export interface PrintSettings {
  colorMode: string;
  colorModeCode: string;
  copies: number;
  finishing: string;
  finishingCode: string;
  notes: string;
  orientation: string;
  orientationCode: string;
  pageRange: string;
  pagesPerSheet: number;
  paperSize: string;
  paperSizeCode: string;
  printSide: string;
  printSideCode: string;
}

export interface PriceBreakdown {
  finishingFee: number;
  pageCount: number;
  printCost: number;
  printRate: number;
  sheetCount: number;
  totalSheetCount: number;
  copies: number;
  total: number;
}

export interface SubmissionFileEntry {
  bucket?: string;
  lastModified?: number;
  name: string;
  path?: string;
  size?: number;
  type?: string;
  url?: string;
}

export interface Order {
  adminNotes?: string;
  branchId?: string;
  branchName?: string;
  customerContact: string;
  customerEmail?: string;
  customerName: string;
  estimatedTotal: number;
  fileLink?: string;
  fileName?: string;
  fileNames?: string[];
  paymentProof?: SubmissionFileEntry;
  guestDeviceId?: string | null;
  id: string;
  orderStatus: OrderStatus;
  pageCount: number;
  paymentMethod: string;
  paymentMethodCode: string;
  paymentProofUrl?: string;
  paymentStatus: PaymentStatus;
  pricingBreakdown?: PriceBreakdown;
  profileId?: string | null;
  queueNumber: number;
  referenceNumber: string;
  settings: PrintSettings;
  submissionFiles?: SubmissionFileEntry[];
  submissionNote?: string;
  submissionType: SubmissionType;
  submittedAt: string;
  updatedAt?: string;
  userType: UserType;
}

export interface User {
  adminAccountId?: string;
  authUserId?: string;
  contact: string;
  email: string;
  id: string;
  isActive?: boolean;
  name: string;
  profileId?: string;
  role: UserRole;
  sessionKind: SessionKind;
  username?: string;
}

export interface GuestReferenceEntry {
  createdAt: string;
  customerName: string;
  estimatedTotal: number;
  orderStatus: OrderStatus;
  queueNumber: number;
  referenceNumber: string;
}

export interface LoginInput {
  identifier: string;
  mode: LoginMode;
  password: string;
}

export interface RegisterInput {
  contact: string;
  email: string;
  name: string;
  password: string;
}

export interface CreateOrderInput {
  customerContact: string;
  customerEmail?: string;
  customerName: string;
  estimatedTotal: number;
  fileLink?: string;
  fileName?: string;
  fileNames?: string[];
  pageCount: number;
  paymentMethod: string;
  paymentMethodCode: string;
  paymentProofFile?: File;
  paymentProofUrl?: string;
  paymentStatus: PaymentStatus;
  pricingBreakdown?: PriceBreakdown;
  settings: PrintSettings;
  submissionFiles?: SubmissionFileEntry[];
  submissionUploadFiles?: File[];
  submissionNote?: string;
  submissionType: SubmissionType;
  userType: UserType;
}

export interface AuthResult {
  error?: string;
  needsEmailConfirmation?: boolean;
  ok: boolean;
  role?: UserRole;
}

export interface CustomerRecord {
  activeOrders: number;
  contact: string;
  email: string;
  id: string;
  isActive: boolean;
  lastOrderAt?: string;
  name: string;
  role: UserRole;
  totalOrders: number;
  totalSpent: number;
}

export interface PaymentRecord {
  amount: number;
  createdAt: string;
  customerName: string;
  id: string;
  methodCode: string;
  notes?: string;
  orderId: string;
  paymentMethodLabel: string;
  proofUrl?: string;
  referenceCode?: string;
  referenceNumber: string;
  statusCode: string;
  updatedAt?: string;
  verifiedBy?: string;
}

export interface BranchRecord {
  address?: string;
  contactNumber?: string;
  email?: string;
  id: string;
  isActive: boolean;
  isDefault: boolean;
  metadata?: Record<string, unknown>;
  name: string;
  slug: string;
}

export interface AdminAuditLog {
  action: string;
  adminDisplayName?: string;
  adminUsername?: string;
  createdAt: string;
  details?: Record<string, unknown>;
  entityId: string;
  entityType: string;
  id: string;
}
