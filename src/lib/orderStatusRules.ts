import { OrderStatus, PaymentStatus } from '../types';

export function getInitialOrderStatusForPaymentStatus(paymentStatus: PaymentStatus) {
  switch (paymentStatus) {
    case PaymentStatus.UNPAID:
    case PaymentStatus.REJECTED:
      return OrderStatus.PENDING_PAYMENT;
    case PaymentStatus.PENDING_VERIFICATION:
      return OrderStatus.PENDING_VERIFICATION;
    case PaymentStatus.PAID:
    default:
      return OrderStatus.UNDER_REVIEW;
  }
}

export function getSyncedOrderStatusForPaymentStatus(
  paymentStatus: PaymentStatus,
  currentOrderStatus?: OrderStatus,
) {
  if (paymentStatus === PaymentStatus.PAID) {
    if (
      currentOrderStatus === OrderStatus.PRINTING ||
      currentOrderStatus === OrderStatus.READY_FOR_PICKUP ||
      currentOrderStatus === OrderStatus.COMPLETED
    ) {
      return currentOrderStatus;
    }

    return OrderStatus.UNDER_REVIEW;
  }

  if (paymentStatus === PaymentStatus.PENDING_VERIFICATION) {
    return OrderStatus.PENDING_VERIFICATION;
  }

  return OrderStatus.PENDING_PAYMENT;
}
