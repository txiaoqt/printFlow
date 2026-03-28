import {
  CatalogData,
  OrderStatus,
  PaymentMethodOption,
  PaymentStatus,
  PrintSettings,
  PriceBreakdown,
  SubmissionType,
  UserType,
} from './types';

export const APP_NAME = 'SwiftPress';
export const ADMIN_USERNAME = 'swiftpress admin';
export const DEFAULT_BRANCH_SLUG = 'main';

export const ORDER_STATUS_CODE_TO_LABEL: Record<string, OrderStatus> = {
  cancelled: OrderStatus.CANCELLED,
  completed: OrderStatus.COMPLETED,
  pending_payment: OrderStatus.PENDING_PAYMENT,
  pending_verification: OrderStatus.PENDING_VERIFICATION,
  printing: OrderStatus.PRINTING,
  ready_for_pickup: OrderStatus.READY_FOR_PICKUP,
  ready_to_print: OrderStatus.READY_TO_PRINT,
  submitted: OrderStatus.SUBMITTED,
  under_review: OrderStatus.UNDER_REVIEW,
};

export const PAYMENT_STATUS_CODE_TO_LABEL: Record<string, PaymentStatus> = {
  paid: PaymentStatus.PAID,
  pending_verification: PaymentStatus.PENDING_VERIFICATION,
  rejected: PaymentStatus.REJECTED,
  unpaid: PaymentStatus.UNPAID,
};

export const USER_TYPE_CODE_TO_LABEL: Record<string, UserType> = {
  guest: UserType.GUEST,
  registered: UserType.REGISTERED,
};

export const SUBMISSION_TYPE_CODE_TO_LABEL: Record<string, SubmissionType> = {
  file: SubmissionType.FILE,
  image: SubmissionType.IMAGE,
  link: SubmissionType.LINK,
  note: SubmissionType.NOTE,
};

export const ORDER_STATUS_LABEL_TO_CODE = invertMap(ORDER_STATUS_CODE_TO_LABEL);
export const PAYMENT_STATUS_LABEL_TO_CODE = invertMap(PAYMENT_STATUS_CODE_TO_LABEL);
export const USER_TYPE_LABEL_TO_CODE = invertMap(USER_TYPE_CODE_TO_LABEL);
export const SUBMISSION_TYPE_LABEL_TO_CODE = invertMap(SUBMISSION_TYPE_CODE_TO_LABEL);

export const ORDER_STATUS_FLOW = [
  OrderStatus.SUBMITTED,
  OrderStatus.UNDER_REVIEW,
  OrderStatus.PENDING_PAYMENT,
  OrderStatus.READY_TO_PRINT,
  OrderStatus.PRINTING,
  OrderStatus.READY_FOR_PICKUP,
  OrderStatus.COMPLETED,
];

export const EMPTY_CATALOG: CatalogData = {
  colorModes: [],
  finishingOptions: [],
  orientations: [],
  paperSizes: [],
  paymentMethods: [],
  printSides: [],
};

export function getDefaultPrintSettings(catalog: CatalogData = EMPTY_CATALOG): PrintSettings {
  const paperSize = getDefaultOption(catalog.paperSizes);
  const colorMode = getDefaultOption(catalog.colorModes);
  const printSide = getDefaultOption(catalog.printSides);
  const orientation = getDefaultOption(catalog.orientations);
  const finishing = getDefaultOption(catalog.finishingOptions);

  return {
    colorMode: colorMode?.label ?? '',
    colorModeCode: colorMode?.code ?? '',
    copies: 1,
    finishing: finishing?.label ?? '',
    finishingCode: finishing?.code ?? '',
    notes: '',
    orientation: orientation?.label ?? '',
    orientationCode: orientation?.code ?? '',
    pageRange: 'All',
    pagesPerSheet: 1,
    paperSize: paperSize?.label ?? '',
    paperSizeCode: paperSize?.code ?? '',
    printSide: printSide?.label ?? '',
    printSideCode: printSide?.code ?? '',
  };
}

export function getDefaultPaymentMethod(catalog: CatalogData = EMPTY_CATALOG): PaymentMethodOption | null {
  return catalog.paymentMethods.find((method) => method.isDefault) ?? catalog.paymentMethods[0] ?? null;
}

export function calculateEstimate(
  pages: number,
  settings: Pick<
    PrintSettings,
    'colorModeCode' | 'copies' | 'finishingCode' | 'paperSizeCode' | 'printSideCode'
  >,
  catalog: CatalogData = EMPTY_CATALOG,
): PriceBreakdown {
  const safePages = Math.max(1, pages);
  const safeCopies = Math.max(1, settings.copies);

  const paperSize = catalog.paperSizes.find((option) => option.code === settings.paperSizeCode);
  const colorMode = catalog.colorModes.find((option) => option.code === settings.colorModeCode);
  const printSide = catalog.printSides.find((option) => option.code === settings.printSideCode);
  const finishing = catalog.finishingOptions.find((option) => option.code === settings.finishingCode);

  const printRate = resolvePrintRate(colorMode?.pricing?.perPage, paperSize?.pricing?.perPage);
  const sheetCount = calculateSheetCount(safePages, settings.printSideCode);
  const totalSheetCount = sheetCount * safeCopies;
  const multiplier = printSide?.pricing?.multiplier ?? 1;
  const printCost = roundMoney(printRate * totalSheetCount * multiplier);
  const finishingFee = calculateFinishingFee(finishing, settings.paperSizeCode, safePages, safeCopies);
  const total = roundMoney(printCost + finishingFee);

  return {
    copies: safeCopies,
    finishingFee,
    pageCount: safePages,
    printCost,
    printRate,
    sheetCount,
    totalSheetCount,
    total,
  };
}

function getDefaultOption<T extends { isDefault?: boolean }>(options: T[]): T | undefined {
  return options.find((option) => option.isDefault) ?? options[0];
}

function invertMap<T extends string>(source: Record<string, T>): Record<T, string> {
  return Object.entries(source).reduce(
    (acc, [key, value]) => ({ ...acc, [value]: key }),
    {} as Record<T, string>,
  );
}

function calculateFinishingFee(
  finishing: CatalogData['finishingOptions'][number] | undefined,
  paperSizeCode: string,
  pages: number,
  copies: number,
) {
  if (!finishing) {
    return 0;
  }

  const paperSizeRate = resolvePaperSizeRate(
    finishing.metadata,
    paperSizeCode,
    typeof finishing.pricing?.perPage === 'number' ? finishing.pricing.perPage : 0,
  );

  return roundMoney(
    (finishing.pricing?.flat ?? 0) +
      (finishing.pricing?.perCopy ?? 0) * copies +
      paperSizeRate * pages * copies,
  );
}

function resolvePrintRate(colorModeRate?: number, paperSizeRate?: number) {
  if (typeof colorModeRate === 'number' && colorModeRate > 0) {
    return roundMoney(colorModeRate);
  }

  if (typeof paperSizeRate === 'number' && paperSizeRate > 0) {
    return roundMoney(paperSizeRate);
  }

  return 0;
}

function resolvePaperSizeRate(metadata: Record<string, unknown> | undefined, paperSizeCode: string, fallback: number) {
  const pricingMap = metadata?.paperSizePricing;
  if (!pricingMap || typeof pricingMap !== 'object' || Array.isArray(pricingMap)) {
    return roundMoney(fallback);
  }

  const resolved = (pricingMap as Record<string, unknown>)[paperSizeCode];
  if (typeof resolved === 'number') {
    return roundMoney(resolved);
  }

  return roundMoney(fallback);
}

function calculateSheetCount(pageCount: number, printSideCode: string) {
  if (printSideCode === 'double') {
    return Math.max(1, Math.ceil(pageCount / 2));
  }

  return Math.max(1, pageCount);
}

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}
