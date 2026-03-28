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
