import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Clock, CheckCircle, Printer, CreditCard, History, Copy } from 'lucide-react';
import { useApp } from '../store';
import { OrderStatus } from '../types';
import { cn, formatCurrency } from '../utils';
import { motion } from 'motion/react';

export const Dashboard = () => {
  const { user, orders } = useApp();
  const userOrders = orders;
  const activeOrders = userOrders.filter(o => o.orderStatus !== OrderStatus.COMPLETED && o.orderStatus !== OrderStatus.CANCELLED);
  const recentOrders = userOrders.filter(o => o.orderStatus === OrderStatus.COMPLETED || o.orderStatus === OrderStatus.CANCELLED).slice(0, 5);

  return (
    <div className="ui-interaction-page space-y-8 px-1 pb-12 sm:px-0 sm:space-y-12 sm:pb-20">
      {/* Welcome Header */}
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center md:gap-6">
        <div className="space-y-2">
          <h1 className="ui-display text-2xl text-slate-900 sm:text-3xl">Welcome back, {user?.name}!</h1>
          <p className="ui-body-copy text-slate-500">You have {activeOrders.length} active print orders today.</p>
        </div>
        <Link
          to="/create-order"
          className="ui-accent-copy group flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3.5 text-white shadow-xl shadow-indigo-100 transition-colors hover:bg-indigo-700 sm:w-auto sm:px-8 sm:py-4"
        >
          <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
          New Print Order
        </Link>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:gap-6 lg:grid-cols-4">
        {[
          { label: 'Total Orders', value: userOrders.length, icon: History, color: 'indigo' },
          { label: 'Active Jobs', value: activeOrders.length, icon: Clock, color: 'amber' },
          { label: 'Completed', value: userOrders.filter(o => o.orderStatus === OrderStatus.COMPLETED).length, icon: CheckCircle, color: 'green' },
          { label: 'Total Spent', value: formatCurrency(userOrders.reduce((acc, o) => acc + o.estimatedTotal, 0)), icon: CreditCard, color: 'purple' },
        ].map((stat, idx) => (
          <div key={idx} className="ui-mobile-card-lg flex items-center gap-3 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm sm:gap-6 sm:rounded-3xl sm:p-6">
            <div className={cn(
              "flex h-10 w-10 items-center justify-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl",
              stat.color === 'indigo' ? "bg-indigo-50 text-indigo-600" :
              stat.color === 'amber' ? "bg-amber-50 text-amber-600" :
              stat.color === 'green' ? "bg-green-50 text-green-600" :
              "bg-purple-50 text-purple-600"
            )}>
              <stat.icon className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 sm:text-xs sm:tracking-widest">{stat.label}</p>
              <p className="ui-metric truncate text-base text-slate-900 sm:text-xl">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Active Orders */}
      <section className="space-y-4 sm:space-y-6">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <h2 className="text-xl font-black text-slate-900 sm:text-2xl">Active Orders</h2>
          <Link to="/track" className="ui-accent-copy text-sm text-indigo-600 hover:underline">View All</Link>
        </div>
        
        <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {activeOrders.length > 0 ? activeOrders.map((order) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="ui-mobile-card-lg group space-y-4 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-lg transition-all hover:border-indigo-200 sm:space-y-6 sm:rounded-[2rem] sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">#{order.referenceNumber}</p>
                  <h3 className="ui-accent-copy max-w-full break-words text-sm text-slate-900 sm:text-base sm:truncate">{order.fileName || 'Untitled Order'}</h3>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Queue</p>
                  <p className="ui-metric text-lg text-indigo-600 sm:text-xl">#{order.queueNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 border-y border-slate-50 py-3 sm:gap-4 sm:py-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-50 text-slate-400">
                  <Printer className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-400 font-bold">Status</p>
                  <p className="text-sm font-bold text-slate-700">{order.orderStatus}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 font-bold">Amount</p>
                  <p className="text-sm font-bold text-slate-700">{formatCurrency(order.estimatedTotal)}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to="/track"
                  state={{ referenceNumber: order.referenceNumber }}
                  className="ui-accent-copy flex-1 rounded-xl bg-indigo-50 py-3 text-center text-sm text-indigo-600 transition-colors hover:bg-indigo-100"
                >
                  Track
                </Link>
                <button
                  onClick={() => void navigator.clipboard.writeText(order.referenceNumber)}
                  className="px-4 py-3 bg-slate-50 text-slate-400 rounded-xl hover:text-slate-600 transition-colors"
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

      {/* Recent History */}
      <section className="space-y-4 sm:space-y-6">
        <h2 className="text-xl font-black text-slate-900 sm:text-2xl">Recent History</h2>
        <div className="space-y-3 md:hidden">
          {recentOrders.length > 0 ? recentOrders.map((order) => (
            <div key={order.id} className="space-y-3 rounded-[1.5rem] border border-slate-100 bg-white p-4 shadow-sm">
              <div className="space-y-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">{order.referenceNumber}</p>
                <p className="ui-accent-copy text-sm text-slate-900">{order.fileName || 'Untitled'}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</p>
                  <p className="font-semibold text-slate-700">{new Date(order.submittedAt).toLocaleDateString()}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Amount</p>
                  <p className="font-semibold text-slate-700">{formatCurrency(order.estimatedTotal)}</p>
                </div>
              </div>
              <span className={cn(
                "inline-flex rounded-full px-2.5 py-1 text-[10px] font-black uppercase",
                order.orderStatus === OrderStatus.COMPLETED ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
              )}>
                {order.orderStatus}
              </span>
            </div>
          )) : (
            <div className="rounded-[1.5rem] border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-sm font-medium italic text-slate-300">
              No order history yet.
            </div>
          )}
        </div>
        <div className="hidden overflow-x-auto rounded-[2rem] border border-slate-100 bg-white shadow-sm md:block">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Reference</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">File Name</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Date</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Amount</th>
                <th className="px-8 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {recentOrders.length > 0 ? recentOrders.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="ui-accent-copy px-8 py-4 text-slate-900">{order.referenceNumber}</td>
                  <td className="px-8 py-4 text-slate-600">{order.fileName || 'Untitled'}</td>
                  <td className="px-8 py-4 text-slate-400 text-sm">{new Date(order.submittedAt).toLocaleDateString()}</td>
                  <td className="ui-metric px-8 py-4 text-slate-900">{formatCurrency(order.estimatedTotal)}</td>
                  <td className="px-8 py-4">
                    <span className={cn(
                      "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                      order.orderStatus === OrderStatus.COMPLETED ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"
                    )}>
                      {order.orderStatus}
                    </span>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="px-8 py-12 text-center text-slate-300 font-medium italic">
                    No order history yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
