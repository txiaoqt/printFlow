import React from 'react';
import { Link } from 'react-router-dom';
import { Plus, Clock, CheckCircle, ArrowRight, Printer, CreditCard, History, User as UserIcon, Bell } from 'lucide-react';
import { useApp } from '../store';
import { OrderStatus, PaymentStatus } from '../types';
import { cn, formatCurrency } from '../utils';
import { motion } from 'motion/react';

export const Dashboard = () => {
  const { user, orders } = useApp();
  const userOrders = orders.filter(o => o.customerEmail === user?.email);
  const activeOrders = userOrders.filter(o => o.orderStatus !== OrderStatus.COMPLETED && o.orderStatus !== OrderStatus.CANCELLED);
  const recentOrders = userOrders.filter(o => o.orderStatus === OrderStatus.COMPLETED || o.orderStatus === OrderStatus.CANCELLED).slice(0, 5);

  return (
    <div className="space-y-12 pb-20">
      {/* Welcome Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-black text-slate-900">Welcome back, {user?.name}!</h1>
          <p className="text-slate-500 font-medium">You have {activeOrders.length} active print orders today.</p>
        </div>
        <Link
          to="/create-order"
          className="px-8 py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-colors shadow-xl shadow-indigo-100 flex items-center gap-2 group"
        >
          <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
          New Print Order
        </Link>
      </header>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: 'Total Orders', value: userOrders.length, icon: History, color: 'indigo' },
          { label: 'Active Jobs', value: activeOrders.length, icon: Clock, color: 'amber' },
          { label: 'Completed', value: userOrders.filter(o => o.orderStatus === OrderStatus.COMPLETED).length, icon: CheckCircle, color: 'green' },
          { label: 'Total Spent', value: formatCurrency(userOrders.reduce((acc, o) => acc + o.estimatedTotal, 0)), icon: CreditCard, color: 'purple' },
        ].map((stat, idx) => (
          <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-6">
            <div className={cn(
              "w-12 h-12 rounded-2xl flex items-center justify-center",
              stat.color === 'indigo' ? "bg-indigo-50 text-indigo-600" :
              stat.color === 'amber' ? "bg-amber-50 text-amber-600" :
              stat.color === 'green' ? "bg-green-50 text-green-600" :
              "bg-purple-50 text-purple-600"
            )}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
              <p className="text-xl font-black text-slate-900">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Active Orders */}
      <section className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-black text-slate-900">Active Orders</h2>
          <Link to="/track" className="text-indigo-600 font-bold text-sm hover:underline">View All</Link>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {activeOrders.length > 0 ? activeOrders.map((order) => (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-lg space-y-6 group hover:border-indigo-200 transition-all"
            >
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">#{order.referenceNumber}</p>
                  <h3 className="font-bold text-slate-900 truncate max-w-[150px]">{order.fileName || 'Untitled Order'}</h3>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Queue</p>
                  <p className="text-xl font-black text-indigo-600">#{order.queueNumber}</p>
                </div>
              </div>

              <div className="flex items-center gap-4 py-4 border-y border-slate-50">
                <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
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
                  className="flex-1 py-3 bg-indigo-50 text-indigo-600 rounded-xl font-bold text-sm text-center hover:bg-indigo-100 transition-colors"
                >
                  Track
                </Link>
                <button className="px-4 py-3 bg-slate-50 text-slate-400 rounded-xl hover:text-slate-600 transition-colors">
                  <Bell className="w-5 h-5" />
                </button>
              </div>
            </motion.div>
          )) : (
            <div className="col-span-full py-20 bg-white rounded-[2rem] border border-dashed border-slate-200 text-center space-y-4">
              <Printer className="w-16 h-16 text-slate-100 mx-auto" />
              <p className="text-slate-400 font-medium">No active orders found. Start your first print job!</p>
            </div>
          )}
        </div>
      </section>

      {/* Recent History */}
      <section className="space-y-6">
        <h2 className="text-2xl font-black text-slate-900">Recent History</h2>
        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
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
                  <td className="px-8 py-4 font-bold text-slate-900">{order.referenceNumber}</td>
                  <td className="px-8 py-4 text-slate-600">{order.fileName || 'Untitled'}</td>
                  <td className="px-8 py-4 text-slate-400 text-sm">{new Date(order.submittedAt).toLocaleDateString()}</td>
                  <td className="px-8 py-4 font-bold text-slate-900">{formatCurrency(order.estimatedTotal)}</td>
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
