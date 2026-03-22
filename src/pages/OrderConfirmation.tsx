import React from 'react';
import { useLocation, Link, Navigate } from 'react-router-dom';
import { CheckCircle, ArrowRight, Printer, Clock, CreditCard, Share2, Download, History } from 'lucide-react';
import { motion } from 'motion/react';
import { Order } from '../types';
import { formatCurrency } from '../utils';

export const OrderConfirmation = () => {
  const location = useLocation();
  const order = location.state?.order as Order;

  if (!order) return <Navigate to="/" replace />;

  return (
    <div className="max-w-3xl mx-auto py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-[3rem] border border-slate-100 shadow-2xl shadow-indigo-100 overflow-hidden"
      >
        {/* Success Header */}
        <div className="bg-gradient-to-br from-indigo-600 to-purple-600 p-12 text-white text-center space-y-6">
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto backdrop-blur-md">
            <CheckCircle className="w-10 h-10 text-white" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black">Order Submitted!</h2>
            <p className="text-indigo-100 font-medium">Your request has been received and added to the queue.</p>
          </div>
        </div>

        {/* Order Details */}
        <div className="p-12 space-y-12">
          <div className="grid grid-cols-2 gap-8">
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Reference Number</p>
              <p className="text-xl font-black text-slate-900">{order.referenceNumber}</p>
            </div>
            <div className="space-y-1 text-right">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Queue Number</p>
              <p className="text-3xl font-black text-indigo-600">#{order.queueNumber}</p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-3xl p-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                <Printer className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold">Print Type</p>
                <p className="text-sm font-bold text-slate-700">{order.settings.paperSize} • {order.settings.colorMode}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold">Payment Method</p>
                <p className="text-sm font-bold text-slate-700">{order.paymentMethod}</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400 font-bold">Estimated Total</p>
                <p className="text-sm font-bold text-slate-700">{formatCurrency(order.estimatedTotal)}</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-bold text-slate-900">What's Next?</h4>
            <div className="space-y-3">
              <div className="flex items-start gap-4 p-4 bg-white border border-slate-100 rounded-2xl">
                <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 shrink-0">1</div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Our staff will review your file and settings. This usually takes 5-10 minutes.
                </p>
              </div>
              <div className="flex items-start gap-4 p-4 bg-white border border-slate-100 rounded-2xl">
                <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 shrink-0">2</div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Once approved, your order will move to the "Ready to Print" stage.
                </p>
              </div>
              <div className="flex items-start gap-4 p-4 bg-white border border-slate-100 rounded-2xl">
                <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 shrink-0">3</div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  You'll receive a notification (if logged in) or can check the tracking page for updates.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 pt-8">
            <Link
              to="/track"
              state={{ referenceNumber: order.referenceNumber }}
              className="flex-1 px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold text-center hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
            >
              <History className="w-5 h-5" />
              Track Order
            </Link>
            <button className="px-8 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-colors flex items-center justify-center gap-2">
              <Download className="w-5 h-5" />
              Save Receipt
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
