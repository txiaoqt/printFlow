import React from 'react';
import { motion } from 'motion/react';
import { AlertCircle, CheckCircle, Clock, CreditCard, Download, History, Printer } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { PaymentStatus, UserType, type Order } from '../types';
import { formatCurrency } from '../utils';

export const OrderConfirmation = () => {
  const location = useLocation();
  const order = location.state?.order as Order | undefined;

  if (!order) {
    return <Navigate to="/" replace />;
  }

  const isAwaitingCashPayment = order.paymentStatus === PaymentStatus.UNPAID;
  const isAwaitingReceiptVerification = order.paymentStatus === PaymentStatus.PENDING_VERIFICATION;

  return (
    <div className="mx-auto max-w-3xl py-6 sm:py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-2xl shadow-indigo-100 sm:rounded-[3rem]"
      >
        <div className="space-y-4 bg-gradient-to-br from-indigo-600 to-purple-600 p-5 text-center text-white sm:space-y-6 sm:p-8 lg:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-md sm:h-20 sm:w-20">
            <CheckCircle className="h-8 w-8 text-white sm:h-10 sm:w-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black sm:text-3xl">Order Submitted!</h2>
            <p className="text-sm font-medium text-indigo-100 sm:text-base">
              Your request has been received and added to the queue.
            </p>
          </div>
        </div>

        <div className="space-y-8 p-5 sm:space-y-12 sm:p-8 lg:p-12">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-8">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Reference Number
              </p>
              <p className="text-xl font-black text-slate-900">{order.referenceNumber}</p>
            </div>
            <div className="space-y-1 text-left sm:text-right">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Queue Number
              </p>
              <p className="text-3xl font-black text-indigo-600">#{order.queueNumber}</p>
            </div>
          </div>

          {order.userType === UserType.GUEST && (
            <div className="rounded-[1.5rem] border border-indigo-100 bg-indigo-50 p-5 sm:rounded-3xl sm:p-6">
              <p className="text-sm font-bold text-indigo-900">Saved on this device</p>
              <p className="mt-2 text-sm leading-relaxed text-indigo-700">
                Your guest reference number has already been stored locally on this device so you
                can reopen tracking even if you miss the screenshot.
              </p>
            </div>
          )}

          {isAwaitingCashPayment && (
            <div className="rounded-[1.5rem] border border-amber-100 bg-amber-50 p-5 text-sm leading-relaxed text-amber-800 sm:rounded-3xl sm:p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-bold text-amber-900">Payment is still needed</p>
                  <p className="mt-1">
                    This cash order will stay on pending payment and will not be reviewed or
                    processed until payment is settled first.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isAwaitingReceiptVerification && (
            <div className="rounded-[1.5rem] border border-blue-100 bg-blue-50 p-5 text-sm leading-relaxed text-blue-800 sm:rounded-3xl sm:p-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
                <div>
                  <p className="font-bold text-blue-900">Receipt sent for checking</p>
                  <p className="mt-1">
                    Your GCash receipt was attached. The order will move forward once the payment is
                    verified.
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 rounded-[1.5rem] bg-slate-50 p-5 sm:gap-8 sm:rounded-3xl sm:p-8 md:grid-cols-3">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                <Printer className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400">Print Type</p>
                <p className="text-sm font-bold text-slate-700">
                  {order.settings.paperSize} | {order.settings.colorMode}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400">Payment Method</p>
                <p className="text-sm font-bold text-slate-700">{order.paymentMethod}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-slate-400">Estimated Total</p>
                <p className="text-sm font-bold text-slate-700">
                  {formatCurrency(order.estimatedTotal)}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-bold text-slate-900">What&apos;s Next?</h4>
            <div className="space-y-3">
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-3.5 sm:p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  1
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  {isAwaitingCashPayment
                    ? 'Please pay first at the counter so the order can move out of pending payment.'
                    : isAwaitingReceiptVerification
                      ? 'Our staff will verify your payment receipt first before reviewing the file and settings.'
                      : 'Our staff will review your file and settings. This usually takes 5 to 10 minutes.'}
                </p>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-3.5 sm:p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  2
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  {isAwaitingCashPayment
                    ? 'Once payment is received, the shop can start reviewing and preparing your order.'
                    : isAwaitingReceiptVerification
                      ? 'Once payment is confirmed, your order will move into the print queue automatically.'
                      : 'Once approved, your order will move into the print queue automatically.'}
                </p>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-3.5 sm:p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  3
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  You can check the tracking page anytime using your reference number.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-4 sm:flex-row sm:pt-8">
            <Link
              to="/track"
              state={{ referenceNumber: order.referenceNumber }}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-8 py-4 text-center font-bold text-white shadow-lg shadow-indigo-100 transition-colors hover:bg-indigo-700"
            >
              <History className="h-5 w-5" />
              Track Order
            </Link>
            <button
              onClick={() => window.print()}
              className="flex items-center justify-center gap-2 rounded-2xl bg-slate-100 px-8 py-4 font-bold text-slate-600 transition-colors hover:bg-slate-200"
            >
              <Download className="h-5 w-5" />
              Save Receipt
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
