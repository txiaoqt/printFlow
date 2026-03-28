import { OrderStatus, PaymentStatus, type Order } from '../types';

export const CUSTOMER_ORDER_STATUS_FLOW = [
  'Pending Payment',
  'Under Review',
  'Printing',
  'Ready for Pickup',
] as const;

export type CustomerOrderStatus = (typeof CUSTOMER_ORDER_STATUS_FLOW)[number];

type OrderStatusLike = Pick<Order, 'orderStatus' | 'paymentStatus'>;
type AdminOrderStatus = Exclude<OrderStatus, OrderStatus.SUBMITTED | OrderStatus.READY_TO_PRINT>;

const ORDER_STATUS_CODES: Record<string, OrderStatus> = {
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

export function normalizeOrderStatus(status: OrderStatus | string | undefined | null) {
  if (!status) {
    return OrderStatus.UNDER_REVIEW;
  }

  if (Object.values(OrderStatus).includes(status as OrderStatus)) {
    return status as OrderStatus;
  }

  const normalizedKey = String(status).trim().toLowerCase().replace(/\s+/g, '_');
  return ORDER_STATUS_CODES[normalizedKey] ?? OrderStatus.UNDER_REVIEW;
}

export function getOrderStatusBadgeClasses(status: OrderStatus | string | undefined | null) {
  switch (normalizeOrderStatus(status)) {
    case OrderStatus.PENDING_PAYMENT:
      return 'border border-[#f3d8a1] bg-[#fff4dd] text-[#9a6700]';
    case OrderStatus.PENDING_VERIFICATION:
    case OrderStatus.UNDER_REVIEW:
    case OrderStatus.SUBMITTED:
    case OrderStatus.READY_TO_PRINT:
      return 'border border-[#cfe1ff] bg-[#edf4ff] text-[#356af6]';
    case OrderStatus.PRINTING:
      return 'border border-[#c9d2ff] bg-[#eef1ff] text-[#4f46e5]';
    case OrderStatus.READY_FOR_PICKUP:
      return 'border border-[#dacbff] bg-[#f5efff] text-[#7c3aed]';
    case OrderStatus.COMPLETED:
      return 'border border-[#ccebd8] bg-[#e9f8ef] text-[#18794e]';
    case OrderStatus.CANCELLED:
      return 'border border-[#d6dee9] bg-[#f1f5f9] text-[#52607a]';
    default:
      return 'border border-[#cfe1ff] bg-[#edf4ff] text-[#356af6]';
  }
}

export function getOrderStatusSelectedClasses(status: OrderStatus | string | undefined | null) {
  switch (normalizeOrderStatus(status)) {
    case OrderStatus.PENDING_PAYMENT:
      return 'border-[#f3d8a1] bg-[#fff4dd] text-[#9a6700]';
    case OrderStatus.PENDING_VERIFICATION:
    case OrderStatus.UNDER_REVIEW:
    case OrderStatus.SUBMITTED:
    case OrderStatus.READY_TO_PRINT:
      return 'border-[#cfe1ff] bg-[#edf4ff] text-[#356af6]';
    case OrderStatus.PRINTING:
      return 'border-[#c9d2ff] bg-[#eef1ff] text-[#4f46e5]';
    case OrderStatus.READY_FOR_PICKUP:
      return 'border-[#dacbff] bg-[#f5efff] text-[#7c3aed]';
    case OrderStatus.COMPLETED:
      return 'border-[#ccebd8] bg-[#e9f8ef] text-[#18794e]';
    case OrderStatus.CANCELLED:
      return 'border-[#d6dee9] bg-[#f1f5f9] text-[#52607a]';
    default:
      return 'border-[#cfe1ff] bg-[#edf4ff] text-[#356af6]';
  }
}

export function getCustomerOrderProgressStatus(order: OrderStatusLike): CustomerOrderStatus {
  if (
    order.paymentStatus === PaymentStatus.UNPAID ||
    order.paymentStatus === PaymentStatus.REJECTED
  ) {
    return 'Pending Payment';
  }

  if (order.orderStatus === OrderStatus.PRINTING) {
    return 'Printing';
  }

  if (
    order.orderStatus === OrderStatus.READY_FOR_PICKUP ||
    order.orderStatus === OrderStatus.COMPLETED
  ) {
    return 'Ready for Pickup';
  }

  return 'Under Review';
}

export function getCustomerOrderStatusLabel(order: OrderStatusLike) {
  if (order.orderStatus === OrderStatus.CANCELLED) {
    return 'Cancelled';
  }

  if (order.orderStatus === OrderStatus.COMPLETED) {
    return 'Completed';
  }

  return getCustomerOrderProgressStatus(order);
}

export function getAdminOrderStatus(order: OrderStatusLike): AdminOrderStatus {
  if (order.orderStatus === OrderStatus.CANCELLED) {
    return OrderStatus.CANCELLED;
  }

  if (order.orderStatus === OrderStatus.COMPLETED) {
    return OrderStatus.COMPLETED;
  }

  if (order.orderStatus === OrderStatus.READY_FOR_PICKUP) {
    return OrderStatus.READY_FOR_PICKUP;
  }

  if (order.orderStatus === OrderStatus.PRINTING) {
    return OrderStatus.PRINTING;
  }

  if (
    order.paymentStatus === PaymentStatus.UNPAID ||
    order.paymentStatus === PaymentStatus.REJECTED
  ) {
    return OrderStatus.PENDING_PAYMENT;
  }

  if (
    order.paymentStatus === PaymentStatus.PENDING_VERIFICATION ||
    order.orderStatus === OrderStatus.PENDING_VERIFICATION
  ) {
    return OrderStatus.PENDING_VERIFICATION;
  }

  return OrderStatus.UNDER_REVIEW;
}
