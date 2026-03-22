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

export interface PrintSettings {
  paperSize: PaperSize;
  colorMode: ColorMode;
  printSide: PrintSide;
  copies: number;
  pageRange: string;
  orientation: Orientation;
  pagesPerSheet: number;
  finishing: FinishingOption;
  notes: string;
}

export interface Order {
  id: string;
  referenceNumber: string;
  queueNumber: number;
  customerName: string;
  customerEmail?: string;
  customerContact: string;
  userType: UserType;
  submissionType: SubmissionType;
  fileName?: string;
  fileLink?: string;
  filePreview?: string;
  pageCount: number;
  settings: PrintSettings;
  estimatedTotal: number;
  paymentMethod: 'Cash' | 'GCash';
  paymentStatus: PaymentStatus;
  paymentProof?: string;
  orderStatus: OrderStatus;
  submittedAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  contact: string;
  role: 'customer' | 'admin';
}
