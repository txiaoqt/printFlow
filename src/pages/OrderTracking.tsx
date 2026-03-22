import React, { useState, useEffect } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Search, History, Clock, Printer, CheckCircle, ArrowRight, User, CreditCard, Info, AlertCircle } from 'lucide-react';
import { useApp } from '../store';
import { OrderStatus, PaymentStatus } from '../types';
import { cn, formatCurrency } from '../utils';
import { motion, AnimatePresence } from 'motion/react';

export const OrderTracking = () => {
  const location = useLocation();
  const { orders } = useApp();
  const [searchRef, setSearchRef] = useState(location.state?.referenceNumber || '');
  const [foundOrder, setFoundOrder] = useState(orders.find(o => o.referenceNumber === searchRef) || null);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const order = orders.find(o => o.referenceNumber.toUpperCase() === searchRef.toUpperCase());
    setFoundOrder(order || null);
  };

  const statuses = [
    OrderStatus.SUBMITTED,
    OrderStatus.UNDER_REVIEW,
    OrderStatus.PENDING_PAYMENT,
    OrderStatus.READY_TO_PRINT,
    OrderStatus.PRINTING,
    OrderStatus.READY_FOR_PICKUP,
    OrderStatus.COMPLETED,
  ];

  const currentStatusIndex = foundOrder ? statuses.indexOf(foundOrder.orderStatus) : -1;

  return (
    <div className="max-w-4xl mx-auto py-12 space-y-12">
      {/* Search Section */}
      <section className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/50 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-black text-slate-900">Track Your Order</h2>
          <p className="text-slate-500 font-medium">Enter your reference number to see real-time updates.</p>
        </div>

        <form onSubmit={handleSearch} className="relative max-w-lg mx-auto">
          <input
            type="text"
            value={searchRef}
            onChange={e => setSearchRef(e.target.value)}
            placeholder="PF-XXXXXXX"
            className="w-full pl-14 pr-32 py-5 bg-slate-50 border border-slate-200 rounded-[2rem] text-lg font-black tracking-widest focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all uppercase placeholder:normal-case placeholder:font-medium placeholder:tracking-normal"
          />
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 w-6 h-6" />
          <button
            type="submit"
            className="absolute right-3 top-1/2 -translate-y-1/2 px-6 py-3 bg-indigo-600 text-white rounded-[1.5rem] font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
          >
            Track
          </button>
        </form>
      </section>

      {/* Order Status Section */}
      <AnimatePresence mode="wait">
        {foundOrder ? (
          <motion.div
            key="found"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-8"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Main Info */}
              <div className="md:col-span-2 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-lg space-y-12">
                <div className="flex justify-between items-start">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Current Status</p>
                    <h3 className="text-2xl font-black text-indigo-600">{foundOrder.orderStatus}</h3>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Queue Number</p>
                    <p className="text-4xl font-black text-slate-900">#{foundOrder.queueNumber}</p>
                  </div>
                </div>

                {/* Status Timeline */}
                <div className="relative pt-8 pb-12">
                  <div className="absolute top-1/2 left-0 right-0 h-1 bg-slate-100 -translate-y-1/2 rounded-full" />
                  <div 
                    className="absolute top-1/2 left-0 h-1 bg-indigo-600 -translate-y-1/2 rounded-full transition-all duration-1000"
                    style={{ width: `${(currentStatusIndex / (statuses.length - 1)) * 100}%` }}
                  />
                  <div className="relative flex justify-between">
                    {statuses.map((status, idx) => (
                      <div key={status} className="flex flex-col items-center gap-3">
                        <div className={cn(
                          "w-5 h-5 rounded-full border-4 transition-all duration-500 z-10",
                          idx <= currentStatusIndex ? "bg-indigo-600 border-indigo-100 scale-125" : "bg-white border-slate-200"
                        )} />
                        <span className={cn(
                          "absolute top-8 text-[10px] font-bold uppercase tracking-tighter whitespace-nowrap transition-all duration-500",
                          idx === currentStatusIndex ? "text-indigo-600 opacity-100" : "text-slate-300 opacity-0 md:opacity-100"
                        )}>
                          {status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8 pt-8 border-t border-slate-100">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Estimated Waiting Time</p>
                    <p className="text-lg font-black text-slate-700">~15 Minutes</p>
                  </div>
                  <div className="space-y-1 text-right">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Orders Ahead</p>
                    <p className="text-lg font-black text-slate-700">3 Customers</p>
                  </div>
                </div>
              </div>

              {/* Order Summary Sidebar */}
              <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-lg space-y-8">
                <h4 className="font-bold text-slate-900 pb-4 border-b border-slate-100">Order Summary</h4>
                
                <div className="space-y-6">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-bold">Customer</p>
                      <p className="text-sm font-bold text-slate-700">{foundOrder.customerName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <Printer className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-bold">Print Settings</p>
                      <p className="text-sm font-bold text-slate-700">{foundOrder.settings.paperSize} • {foundOrder.settings.colorMode}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400 font-bold">Payment Status</p>
                      <span className={cn(
                        "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                        foundOrder.paymentStatus === PaymentStatus.PAID ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"
                      )}>
                        {foundOrder.paymentStatus}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-bold text-xs uppercase">Total Amount</span>
                    <span className="text-xl font-black text-indigo-600">{formatCurrency(foundOrder.estimatedTotal)}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : searchRef ? (
          <motion.div
            key="not-found"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-20 space-y-4"
          >
            <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center text-red-500 mx-auto">
              <AlertCircle className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-900">Order Not Found</h3>
              <p className="text-slate-500">Please check your reference number and try again.</p>
            </div>
          </motion.div>
        ) : (
          <div className="text-center py-20 text-slate-300">
            <History className="w-20 h-20 mx-auto opacity-20" />
            <p className="mt-4 font-medium">Your tracking details will appear here.</p>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
