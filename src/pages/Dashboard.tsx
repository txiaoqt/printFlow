import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Clock, CheckCircle, Printer, CreditCard, History, Copy } from 'lucide-react';
import { getCustomerOrderStatusLabel } from '../lib/orderStatusUi';
import {
  getCustomerOrderStatusTextClasses,
} from '../lib/customerStatusPalette';
import { useApp } from '../store';
import { OrderStatus, PaymentStatus } from '../types';
import { cn, formatCurrency } from '../utils';
import { AnimatePresence, motion } from 'motion/react';

export const Dashboard = () => {
  const { user, orders } = useApp();
  const userOrders = orders;
  const activeOrders = userOrders.filter(
    (o) => o.orderStatus !== OrderStatus.COMPLETED && o.orderStatus !== OrderStatus.CANCELLED,
  );
  const paidOrders = userOrders.filter((order) => order.paymentStatus === PaymentStatus.PAID);
  const actualSpent = paidOrders.reduce((sum, order) => sum + order.estimatedTotal, 0);
  const [copiedReference, setCopiedReference] = React.useState('');

  React.useEffect(() => {
    if (!copiedReference) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCopiedReference('');
    }, 1500);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [copiedReference]);

  async function handleCopyReference(referenceNumber: string) {
    try {
      await navigator.clipboard.writeText(referenceNumber);
      setCopiedReference(referenceNumber);
    } catch {
      setCopiedReference('');
    }
  }

  return (
    <div className="ui-interaction-page space-y-8 px-1 pb-12 sm:px-0 sm:space-y-12 sm:pb-20">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
              Dashboard
            </p>
            <h1 className="ui-page-title text-slate-950">
              Welcome back, {user?.name}!
            </h1>
          </div>
          <Link
            to="/create-order"
            className="ui-accent-copy ui-brand-shadow group flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] px-5 py-3.5 text-white transition-colors hover:bg-[var(--site-primary-strong)] sm:w-auto sm:px-8 sm:py-4"
          >
            <Plus className="h-5 w-5 transition-transform group-hover:rotate-90" />
            New Print Order
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
        {[
          { label: 'Total Orders', value: userOrders.length, icon: History, color: 'indigo' },
          { label: 'Active Jobs', value: activeOrders.length, icon: Clock, color: 'amber' },
          {
            label: 'Completed',
            value: userOrders.filter((o) => o.orderStatus === OrderStatus.COMPLETED).length,
            icon: CheckCircle,
            color: 'green',
          },
          {
            label: 'Actual Spent',
            value: formatCurrency(actualSpent),
            icon: CreditCard,
            color: 'purple',
          },
        ].map((stat, idx) => (
          <div
            key={idx}
            className="ui-mobile-card-lg flex h-full flex-col items-start gap-2 rounded-[1.35rem] border border-slate-100 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:gap-6 sm:rounded-3xl sm:p-6"
          >
            <div
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl',
                stat.color === 'indigo'
                  ? 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                  : stat.color === 'amber'
                    ? 'bg-[var(--site-warning-soft)] text-[var(--site-warning)]'
                    : stat.color === 'green'
                      ? 'bg-[var(--site-success-soft)] text-[var(--site-success)]'
                      : 'bg-[var(--site-accent-soft)] text-[var(--site-accent)]',
              )}
            >
              <stat.icon className="h-[18px] w-[18px] sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="ui-accent-kicker text-[9px] uppercase leading-tight text-slate-400 sm:text-xs">
                {stat.label}
              </p>
              <p className="ui-metric text-base text-slate-900 sm:text-[1.75rem]">
                {stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <section className="space-y-4 sm:space-y-6">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <h2 className="ui-section-title text-slate-900 sm:text-[2rem]">Active Orders</h2>
          <Link
            to="/track"
            className="ui-accent-copy text-sm text-[var(--site-primary)] hover:underline"
          >
            View All
          </Link>
        </div>
        
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-6 xl:grid-cols-3">
          {activeOrders.length > 0 ? activeOrders.map((order) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="ui-mobile-card-lg ui-surface-shadow group space-y-4 rounded-[1.5rem] border border-[var(--site-border)] bg-white p-4 transition-all hover:border-[var(--site-border-strong)] sm:space-y-6 sm:rounded-[2rem] sm:p-6"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="ui-accent-kicker text-[10px] uppercase text-slate-400">
                    #{order.referenceNumber}
                  </p>
                  <h3 className="ui-card-title ui-accent-copy break-words pr-2 text-slate-900">
                    {order.fileName || 'Untitled Order'}
                  </h3>
                </div>
                <div className="shrink-0 rounded-2xl bg-[var(--site-primary-soft)] px-3 py-2 text-right">
                  <p className="ui-accent-kicker text-[10px] uppercase text-slate-400">Queue</p>
                  <p className="ui-metric text-lg text-[var(--site-primary)] sm:text-xl">#{order.queueNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 border-y border-slate-50 py-3 sm:gap-4 sm:py-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                  <Printer className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className="ui-accent-kicker text-[10px] uppercase text-slate-400">Status</p>
                  <p
                    className={cn(
                      'ui-card-title mt-1',
                      getCustomerOrderStatusTextClasses(getCustomerOrderStatusLabel(order)),
                    )}
                  >
                    {getCustomerOrderStatusLabel(order)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="ui-accent-kicker text-[10px] uppercase text-slate-400">Amount</p>
                  <p className="ui-card-title mt-1 text-slate-700">
                    {formatCurrency(order.estimatedTotal)}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Link
                  to="/track"
                  state={{ referenceNumber: order.referenceNumber }}
                  className="ui-accent-copy flex-1 rounded-xl bg-[var(--site-primary-soft)] py-3 text-center text-sm text-[var(--site-primary)] transition-colors hover:bg-[#e4eeff]"
                >
                  Track
                </Link>
                <button
                  onClick={() => void handleCopyReference(order.referenceNumber)}
                  className="flex min-h-12 items-center justify-center rounded-xl bg-slate-50 px-4 py-3 text-slate-400 transition-colors hover:text-slate-600 sm:w-12"
                  title="Copy reference number"
                >
                  <Copy className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )) : (
            <div className="ui-mobile-card-lg col-span-full space-y-4 rounded-[1.5rem] border border-dashed border-slate-200 bg-white py-12 text-center sm:rounded-[2rem] sm:py-20">
              <Printer className="mx-auto h-14 w-14 text-slate-100 sm:h-16 sm:w-16" />
              <p className="px-6 text-sm font-medium text-slate-400 sm:text-base">No active orders found. Start your first print job!</p>
            </div>
          )}
        </div>
      </section>

      <AnimatePresence>
        {copiedReference && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/25 px-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 8 }}
              className="w-full max-w-sm rounded-[1.75rem] border border-white/70 bg-white p-5 text-center shadow-2xl shadow-slate-900/15 sm:p-6"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--site-success-soft)] text-[var(--site-success)]">
                <CheckCircle className="h-6 w-6" />
              </div>
              <p className="ui-card-title ui-accent-copy mt-4 text-slate-900">
                Successfully copied
              </p>
              <p className="ui-secondary-copy mt-2 break-all text-slate-500">{copiedReference}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
