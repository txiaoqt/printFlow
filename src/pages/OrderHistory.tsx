import { Link } from 'react-router-dom';
import { CheckCircle, Clock, CreditCard, History, Printer, Search } from 'lucide-react';
import { getCustomerOrderStatusLabel } from '../lib/orderStatusUi';
import { useApp } from '../store';
import { OrderStatus, PaymentStatus } from '../types';
import { cn, formatCurrency } from '../utils';

function formatHistoryTimestamp(value: string) {
  return new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function formatHistoryTableDate(value: string) {
  return new Intl.DateTimeFormat('en-PH', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
}

function getHistoryStatusBadgeClasses(statusLabel: string) {
  switch (statusLabel) {
    case 'Completed':
      return 'bg-emerald-50 text-emerald-700';
    case 'Cancelled':
      return 'bg-rose-50 text-rose-700';
    case 'Pending Payment':
      return 'bg-amber-50 text-amber-700';
    case 'Ready for Pickup':
      return 'bg-emerald-50 text-emerald-700';
    case 'Printing':
      return 'bg-indigo-50 text-indigo-700';
    default:
      return 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]';
  }
}

export const OrderHistory = () => {
  const { orders, user } = useApp();
  const historyOrders = [...orders].sort(
    (left, right) =>
      new Date(right.updatedAt || right.submittedAt).getTime() -
      new Date(left.updatedAt || left.submittedAt).getTime(),
  );
  const completedOrders = historyOrders.filter((order) => order.orderStatus === OrderStatus.COMPLETED);
  const activeOrders = historyOrders.filter(
    (order) =>
      order.orderStatus !== OrderStatus.COMPLETED && order.orderStatus !== OrderStatus.CANCELLED,
  );
  const paidOrders = historyOrders.filter((order) => order.paymentStatus === PaymentStatus.PAID);
  const actualSpent = paidOrders.reduce((sum, order) => sum + order.estimatedTotal, 0);

  return (
    <div className="ui-interaction-page space-y-8 px-1 pb-12 sm:px-0 sm:space-y-10 sm:pb-20">
      <header className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
              History
            </p>
            <h1 className="ui-page-title text-slate-950">
              Past orders for {user?.name || 'your account'}
            </h1>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
            <Link
              to="/track"
              className="ui-accent-copy flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--site-border)] px-5 py-3 text-slate-700 transition-colors hover:border-[var(--site-border-strong)] hover:bg-slate-50 sm:w-auto"
            >
              <Search className="h-4 w-4" />
              Track Order
            </Link>
            <Link
              to="/create-order"
              className="ui-accent-copy ui-brand-shadow flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] px-5 py-3 text-white transition-colors hover:bg-[var(--site-primary-strong)] sm:w-auto"
            >
              <Printer className="h-4 w-4" />
              New Print Order
            </Link>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
        {[
          { label: 'Total History', value: historyOrders.length, icon: History, color: 'indigo' },
          { label: 'Active', value: activeOrders.length, icon: Clock, color: 'amber' },
          { label: 'Completed', value: completedOrders.length, icon: CheckCircle, color: 'green' },
          {
            label: 'Actual Spent',
            value: formatCurrency(actualSpent),
            icon: CreditCard,
            color: 'purple',
          },
        ].map((stat, idx) => (
          <div
            key={idx}
            className="ui-mobile-card-lg flex items-center gap-3 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:gap-6 sm:rounded-3xl sm:p-6"
          >
            <div
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl',
                stat.color === 'indigo'
                  ? 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                  : stat.color === 'amber'
                    ? 'bg-[var(--site-warning-soft)] text-[var(--site-warning)]'
                    : stat.color === 'green'
                      ? 'bg-[var(--site-success-soft)] text-[var(--site-success)]'
                      : 'bg-[var(--site-accent-soft)] text-[var(--site-accent)]',
              )}
            >
              <stat.icon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <p className="ui-accent-kicker text-[10px] uppercase text-slate-400 sm:text-xs">
                {stat.label}
              </p>
              <p className="ui-metric mt-1 text-lg text-slate-900 sm:text-[1.75rem]">
                {stat.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      <section className="space-y-4 sm:space-y-6">
        <h2 className="ui-section-title text-slate-900 sm:text-[2rem]">Recent History</h2>

        <div className="space-y-3 lg:hidden">
          {historyOrders.length > 0 ? (
            historyOrders.map((order) => {
              const updatedAt = order.updatedAt || order.submittedAt;
              const statusLabel = getCustomerOrderStatusLabel(order);

              return (
                <article
                  key={order.id}
                  className="ui-mobile-card-lg ui-surface-shadow space-y-4 rounded-[1.5rem] border border-[var(--site-border)] bg-white p-4 sm:rounded-[2rem] sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="ui-accent-kicker text-[10px] uppercase text-slate-400">
                        Reference
                      </p>
                      <Link
                        to="/track"
                        state={{ referenceNumber: order.referenceNumber }}
                        className="ui-accent-copy break-all text-sm text-[var(--site-primary)] hover:underline"
                      >
                        {order.referenceNumber}
                      </Link>
                    </div>
                    <span
                      className={cn(
                        'ui-accent-copy inline-flex rounded-full px-3 py-1.5 text-xs',
                        getHistoryStatusBadgeClasses(statusLabel),
                      )}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h3 className="ui-card-title break-words text-slate-900">
                      {order.fileName || 'Untitled order'}
                    </h3>
                    <p className="ui-secondary-copy text-slate-500">
                      {formatHistoryTimestamp(updatedAt)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
                    <div>
                      <p className="ui-accent-kicker text-[10px] uppercase text-slate-400">
                        Amount
                      </p>
                      <p className="ui-card-title mt-1 text-slate-900">
                        {formatCurrency(order.estimatedTotal)}
                      </p>
                    </div>
                    <Link
                      to="/track"
                      state={{ referenceNumber: order.referenceNumber }}
                      className="ui-accent-copy text-sm text-[var(--site-primary)] hover:underline"
                    >
                      View tracking
                    </Link>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="rounded-[1.5rem] border border-dashed border-[var(--site-border)] bg-white px-5 py-10 text-center shadow-sm">
              <p className="ui-secondary-copy italic text-slate-400">No order history yet.</p>
            </div>
          )}
        </div>

        <div className="hidden overflow-hidden rounded-[1.75rem] border border-[var(--site-border)] bg-white shadow-sm lg:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse">
              <thead className="bg-slate-50/80">
                <tr className="border-b border-slate-100">
                  {['Reference', 'File Name', 'Date', 'Amount', 'Status'].map((heading) => (
                    <th
                      key={heading}
                      className="ui-accent-kicker px-8 py-5 text-left text-[11px] uppercase text-slate-400"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyOrders.length > 0 ? (
                  historyOrders.map((order) => {
                    const updatedAt = order.updatedAt || order.submittedAt;
                    const statusLabel = getCustomerOrderStatusLabel(order);

                    return (
                      <tr key={order.id} className="transition-colors hover:bg-slate-50/60">
                        <td className="px-8 py-5 align-top">
                          <Link
                            to="/track"
                            state={{ referenceNumber: order.referenceNumber }}
                            className="ui-accent-copy text-[var(--site-primary)] hover:underline"
                          >
                            {order.referenceNumber}
                          </Link>
                        </td>
                        <td className="px-8 py-5 align-top">
                          <p className="ui-accent-copy text-slate-900">
                            {order.fileName || 'Untitled order'}
                          </p>
                        </td>
                        <td className="px-8 py-5 align-top">
                          <p className="ui-secondary-copy text-slate-600">
                            {formatHistoryTableDate(updatedAt)}
                          </p>
                        </td>
                        <td className="px-8 py-5 align-top">
                          <p className="ui-metric text-slate-900">
                            {formatCurrency(order.estimatedTotal)}
                          </p>
                        </td>
                        <td className="px-8 py-5 align-top">
                          <span
                            className={cn(
                              'ui-accent-copy inline-flex rounded-full px-3 py-1.5 text-xs',
                              getHistoryStatusBadgeClasses(statusLabel),
                            )}
                          >
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-8 py-16 text-center">
                      <p className="ui-accent-copy text-lg italic text-slate-300">
                        No order history yet.
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
