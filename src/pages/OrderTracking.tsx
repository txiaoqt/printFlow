import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  CreditCard,
  History,
  Printer,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { APP_NAME } from '../constants';
import {
  CUSTOMER_ORDER_STATUS_FLOW,
  getCustomerOrderProgressStatus,
  getCustomerOrderStatusLabel,
} from '../lib/orderStatusUi';
import { getPaymentStatusLabel } from '../lib/paymentStatusUi';
import {
  getCustomerOrderStatusAccentClasses,
  getCustomerOrderStatusTextClasses,
  getPaymentStatusToneClasses,
} from '../lib/customerStatusPalette';
import { useApp } from '../store';
import { Order, OrderStatus } from '../types';
import { cn, formatCurrency } from '../utils';

export const OrderTracking = () => {
  const location = useLocation();
  const { guestReferences, removeGuestReference, trackOrder, user } = useApp();
  const [searchRef, setSearchRef] = useState(
    location.state?.referenceNumber || guestReferences[0]?.referenceNumber || '',
  );
  const [foundOrder, setFoundOrder] = useState<Order | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const routedReference = location.state?.referenceNumber;
    if (!routedReference) {
      return;
    }

    setSearchRef(routedReference);
    void performSearch(routedReference);
  }, [location.state?.referenceNumber]);

  useEffect(() => {
    if (location.state?.referenceNumber || hasSearched || !guestReferences[0]?.referenceNumber) {
      return;
    }

    void performSearch(guestReferences[0].referenceNumber);
  }, [guestReferences, hasSearched, location.state?.referenceNumber]);

  async function performSearch(referenceNumber: string) {
    const trimmed = referenceNumber.trim();
    if (!trimmed) {
      setFoundOrder(null);
      setHasSearched(false);
      return;
    }

    setIsSearching(true);
    const order = await trackOrder(trimmed);
    setFoundOrder(order);
    setHasSearched(true);
    setIsSearching(false);
  }

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    await performSearch(searchRef);
  };

  const customerStatus = foundOrder ? getCustomerOrderStatusLabel(foundOrder) : '';
  const isCancelledOrder = foundOrder?.orderStatus === OrderStatus.CANCELLED;
  const currentProgressStatus = foundOrder ? getCustomerOrderProgressStatus(foundOrder) : null;
  const currentStatusAccent = getCustomerOrderStatusAccentClasses(
    customerStatus || currentProgressStatus,
  );
  const currentStatusIndex = currentProgressStatus
    ? CUSTOMER_ORDER_STATUS_FLOW.indexOf(currentProgressStatus)
    : -1;

  return (
    <div className="ui-interaction-page mx-auto max-w-4xl space-y-8 px-1 py-4 sm:px-0 sm:space-y-12 sm:py-12">
      <section className="ui-mobile-surface space-y-6 rounded-[1.75rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_24px_70px_-40px_rgba(53,106,246,0.35)] sm:space-y-8 sm:rounded-[2.5rem] sm:p-8">
        <div className="space-y-2 text-center">
          <h2 className="ui-section-title text-slate-900 sm:text-[2.3rem]">Track Your Order</h2>
          <p className="ui-body-copy text-slate-500">
            Enter your reference number to see the latest order details from {APP_NAME}.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="relative mx-auto flex max-w-lg flex-col gap-3 rounded-[1.5rem] border border-[var(--site-border)] bg-[var(--site-primary-soft)]/25 p-3 sm:block sm:border-0 sm:bg-transparent sm:p-0"
        >
          <input
            type="text"
            value={searchRef}
            onChange={(event) => setSearchRef(event.target.value)}
            placeholder="PF-XXXXXXX"
            className="ui-site-field w-full rounded-[1.25rem] border border-[var(--site-border)] bg-white py-4 pl-12 pr-4 text-base font-black uppercase tracking-widest placeholder:normal-case placeholder:font-medium placeholder:tracking-normal sm:rounded-[2rem] sm:bg-[var(--site-primary-soft)]/35 sm:py-5 sm:pl-14 sm:pr-32 sm:text-lg"
          />
          <Search className="absolute left-4 top-[1.15rem] h-5 w-5 text-slate-400 sm:left-5 sm:top-1/2 sm:h-6 sm:w-6 sm:-translate-y-1/2" />
          <button
            type="submit"
            disabled={isSearching}
            className="ui-accent-copy ui-brand-shadow w-full rounded-xl bg-[var(--site-primary)] px-6 py-3 text-white transition-colors hover:bg-[var(--site-primary-strong)] disabled:opacity-60 sm:absolute sm:right-3 sm:top-1/2 sm:w-auto sm:-translate-y-1/2 sm:rounded-[1.5rem]"
          >
            {isSearching ? 'Searching...' : 'Track'}
          </button>
        </form>

        {guestReferences.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <p className="text-sm font-bold text-slate-700">Saved on this device</p>
              {!user && (
                <Link
                  to="/guest"
                  className="text-xs font-bold text-[var(--site-primary)] hover:underline"
                >
                  Create another guest order
                </Link>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {guestReferences.map((reference) => (
                <div
                  key={reference.referenceNumber}
                  className="ui-mobile-card flex flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <button
                    onClick={() => {
                      setSearchRef(reference.referenceNumber);
                      void performSearch(reference.referenceNumber);
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Reference
                    </p>
                    <p className="ui-metric break-words text-sm text-slate-900">
                      {reference.referenceNumber}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Queue #{reference.queueNumber} | {formatCurrency(reference.estimatedTotal)}
                    </p>
                  </button>
                  <button
                    onClick={() => removeGuestReference(reference.referenceNumber)}
                    className="self-end rounded-xl p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 sm:self-auto"
                    title="Remove saved reference"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <AnimatePresence mode="wait">
        {foundOrder ? (
          <motion.div
            key="found"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-6 sm:space-y-8"
          >
            <div className="grid grid-cols-1 gap-4 sm:gap-8 md:grid-cols-3">
              <div className="ui-mobile-surface space-y-8 rounded-[1.75rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_18px_45px_-36px_rgba(53,106,246,0.4)] sm:space-y-12 sm:rounded-[2.5rem] sm:p-8 md:col-span-2">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Current Status
                    </p>
                    <h3
                      className={cn('text-xl font-black sm:text-2xl', getCustomerOrderStatusTextClasses(customerStatus))}
                    >
                      {customerStatus}
                    </h3>
                  </div>
                  <div className="space-y-1 text-left sm:text-right">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Queue Number
                    </p>
                    <p className="ui-metric text-2xl text-slate-900 sm:text-4xl">
                      #{foundOrder.queueNumber}
                    </p>
                  </div>
                </div>

                {isCancelledOrder && (
                  <div className="flex items-start gap-3 rounded-[1.35rem] border border-slate-200 bg-slate-50 px-4 py-3.5">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-slate-500" />
                    <div className="space-y-1">
                      <p className="ui-accent-copy text-sm text-slate-700">
                        This order was cancelled by the administrator.
                      </p>
                      <p className="ui-secondary-copy text-slate-600">
                        Contact the print shop if you think this is a mistake or if you need help
                        with a replacement request.
                      </p>
                    </div>
                  </div>
                )}

                <div className="space-y-4 sm:hidden">
                  {CUSTOMER_ORDER_STATUS_FLOW.map((status, index) => (
                    <div key={status} className="flex items-start gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={cn(
                            'mt-0.5 h-4 w-4 rounded-full border-4',
                            index <= currentStatusIndex
                              ? currentStatusAccent.dot
                              : 'border-slate-200 bg-white',
                          )}
                        />
                        {index < CUSTOMER_ORDER_STATUS_FLOW.length - 1 && (
                          <div
                            className={cn(
                              'mt-2 h-7 w-0.5',
                              index < currentStatusIndex
                                ? currentStatusAccent.bar
                                : 'bg-slate-200',
                            )}
                          />
                        )}
                      </div>
                      <div className="pb-3">
                        <p
                          className={cn(
                            'text-sm font-bold',
                            index === currentStatusIndex
                              ? getCustomerOrderStatusTextClasses(status)
                              : index < currentStatusIndex
                                ? 'text-slate-700'
                                : 'text-slate-400',
                          )}
                        >
                          {status}
                        </p>
                        <p className="text-xs text-slate-400">
                          {index < currentStatusIndex
                            ? 'Completed'
                            : index === currentStatusIndex
                              ? 'Current stage'
                              : 'Upcoming'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="relative hidden pb-12 pt-8 sm:block">
                  <div className="absolute left-0 right-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[var(--site-primary-soft)]" />
                  <div
                    className={cn(
                      'absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full transition-all duration-1000',
                      currentStatusAccent.bar,
                    )}
                    style={{
                      width:
                        currentStatusIndex >= 0
                          ? `${(currentStatusIndex / (CUSTOMER_ORDER_STATUS_FLOW.length - 1)) * 100}%`
                          : '0%',
                    }}
                  />
                  <div className="relative flex justify-between">
                    {CUSTOMER_ORDER_STATUS_FLOW.map((status, index) => (
                      <div key={status} className="flex flex-col items-center gap-3">
                        <div
                          className={cn(
                            'z-10 h-5 w-5 rounded-full border-4 transition-all duration-500',
                            index <= currentStatusIndex
                              ? cn('scale-125', currentStatusAccent.dot)
                              : 'border-slate-200 bg-white',
                          )}
                        />
                        <span
                          className={cn(
                            'absolute top-8 whitespace-nowrap text-[10px] font-bold uppercase tracking-tighter transition-all duration-500',
                            index === currentStatusIndex
                              ? `${getCustomerOrderStatusTextClasses(status)} opacity-100`
                              : 'text-slate-300 opacity-0 md:opacity-100',
                          )}
                        >
                          {status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 border-t border-slate-100 pt-6 sm:grid-cols-2 sm:gap-8 sm:pt-8">
                  <div className="space-y-1">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Received
                    </p>
                    <p className="break-words text-base font-black text-slate-700 sm:text-lg">
                      {new Date(foundOrder.submittedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="space-y-1 text-left sm:text-right">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Last Updated
                    </p>
                    <p className="break-words text-base font-black text-slate-700 sm:text-lg">
                      {new Date(foundOrder.updatedAt || foundOrder.submittedAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="ui-mobile-surface space-y-6 rounded-[1.75rem] border border-[var(--site-border)] bg-white p-4 shadow-[0_18px_45px_-36px_rgba(53,106,246,0.4)] sm:space-y-8 sm:rounded-[2.5rem] sm:p-8">
                <h4 className="ui-display border-b border-slate-100 pb-4 text-slate-900">
                  Order Summary
                </h4>

                <div className="space-y-5 sm:space-y-6">
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                      <User className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400">Customer</p>
                      <p className="text-sm font-bold text-slate-700">{foundOrder.customerName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                      <Printer className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400">Print Settings</p>
                      <p className="break-words text-sm font-bold text-slate-700">
                        {foundOrder.settings.paperSize} | {foundOrder.settings.colorMode}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-400">Payment Status</p>
                      <span
                        className={cn('rounded-full px-2 py-1 text-[10px] font-black uppercase', getPaymentStatusToneClasses(foundOrder.paymentStatus))}
                      >
                        {getPaymentStatusLabel(foundOrder.paymentStatus, { audience: 'customer' })}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-100 pt-5 sm:pt-6">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Pages</span>
                    <span className="ui-metric text-sm text-slate-900">{foundOrder.pageCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Copies</span>
                    <span className="ui-metric text-sm text-slate-900">
                      {foundOrder.settings.copies}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-400">Total Amount</span>
                    <span className="ui-metric text-lg text-[var(--site-primary)] sm:text-xl">
                      {formatCurrency(foundOrder.estimatedTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : hasSearched ? (
          <motion.div
            key="not-found"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4 py-12 text-center sm:py-20"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500 sm:h-20 sm:w-20">
              <AlertCircle className="h-8 w-8 sm:h-10 sm:w-10" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-slate-900">Order Not Found</h3>
              <p className="text-slate-500">Please check your reference number and try again.</p>
            </div>
          </motion.div>
        ) : (
          <div className="py-12 text-center text-slate-300 sm:py-20">
            <History className="mx-auto h-16 w-16 opacity-20 sm:h-20 sm:w-20" />
            <p className="mt-4 font-medium">Your tracking details will appear here.</p>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
