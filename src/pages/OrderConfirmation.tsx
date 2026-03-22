import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle, Clock, CreditCard, Download, History, Printer } from 'lucide-react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { UserType, type Order } from '../types';
import { formatCurrency } from '../utils';

export const OrderConfirmation = () => {
  const location = useLocation();
  const order = location.state?.order as Order | undefined;

  if (!order) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="max-w-3xl mx-auto py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="overflow-hidden rounded-[3rem] border border-slate-100 bg-white shadow-2xl shadow-indigo-100"
      >
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-12 text-center text-white space-y-6">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-white/20 backdrop-blur-md">
            <CheckCircle className="h-10 w-10 text-white" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black">Order Submitted!</h2>
            <p className="font-medium text-indigo-100">
              Your request has been received and added to the queue.
            </p>
          </div>
        </div>

        <div className="space-y-12 p-12">
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Reference Number
              </p>
              <p className="text-xl font-black text-slate-900">{order.referenceNumber}</p>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                Queue Number
              </p>
              <p className="text-3xl font-black text-indigo-600">#{order.queueNumber}</p>
            </div>
          </div>

          {order.userType === UserType.GUEST && (
            <div className="rounded-3xl border border-indigo-100 bg-indigo-50 p-6">
              <p className="text-sm font-bold text-indigo-900">Saved on this device</p>
              <p className="mt-2 text-sm leading-relaxed text-indigo-700">
                Your guest reference number has already been stored locally on this device so you
                can reopen tracking even if you miss the screenshot.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-8 rounded-3xl bg-slate-50 p-8 md:grid-cols-3">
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
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  1
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  Our staff will review your file and settings. This usually takes 5 to 10 minutes.
                </p>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  2
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  Once approved, your order will move into the print queue automatically.
                </p>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-white p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  3
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  You can check the tracking page anytime using your reference number.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 pt-8 sm:flex-row">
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
