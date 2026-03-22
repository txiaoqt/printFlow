import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  ShoppingBag, 
  Users, 
  CreditCard, 
  Settings, 
  Search, 
  Filter, 
  MoreVertical, 
  CheckCircle, 
  Clock, 
  Printer, 
  AlertCircle, 
  Eye, 
  Check, 
  X, 
  ArrowRight, 
  FileText, 
  Link as LinkIcon, 
  Image as ImageIcon,
  User as UserIcon,
  Phone,
  Mail,
  ChevronRight,
  ChevronLeft
} from 'lucide-react';
import { useApp } from '../store';
import { OrderStatus, PaymentStatus, UserType, SubmissionType } from '../types';
import { cn, formatCurrency } from '../utils';
import { motion, AnimatePresence } from 'motion/react';

export const AdminDashboard = () => {
  const { orders, updateOrder } = useApp();
  const [activeTab, setActiveTab] = useState('orders');
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredOrders = orders.filter(order => {
    const matchesSearch = order.customerName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         order.referenceNumber.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === 'all' || order.orderStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stats = [
    { label: 'Total Orders', value: orders.length, icon: ShoppingBag, color: 'indigo' },
    { label: 'Pending Review', value: orders.filter(o => o.orderStatus === OrderStatus.SUBMITTED).length, icon: AlertCircle, color: 'amber' },
    { label: 'Ready to Print', value: orders.filter(o => o.orderStatus === OrderStatus.READY_TO_PRINT).length, icon: Printer, color: 'blue' },
    { label: 'Completed Today', value: orders.filter(o => o.orderStatus === OrderStatus.COMPLETED).length, icon: CheckCircle, color: 'green' },
  ];

  const handleUpdateStatus = (id: string, status: OrderStatus) => {
    updateOrder(id, { orderStatus: status });
    if (selectedOrder?.id === id) {
      setSelectedOrder({ ...selectedOrder, orderStatus: status });
    }
  };

  const handleVerifyPayment = (id: string) => {
    updateOrder(id, { paymentStatus: PaymentStatus.PAID });
    if (selectedOrder?.id === id) {
      setSelectedOrder({ ...selectedOrder, paymentStatus: PaymentStatus.PAID });
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 min-h-[calc(100vh-12rem)]">
      {/* Admin Sidebar */}
      <aside className="w-full lg:w-64 space-y-2">
        {[
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'orders', label: 'Orders', icon: ShoppingBag },
          { id: 'queue', label: 'Queue Management', icon: Clock },
          { id: 'payments', label: 'Payments', icon: CreditCard },
          { id: 'customers', label: 'Customers', icon: Users },
          { id: 'settings', label: 'Settings', icon: Settings },
        ].map(item => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all",
              activeTab === item.id ? "bg-indigo-600 text-white shadow-lg shadow-indigo-100" : "text-slate-500 hover:bg-slate-100"
            )}
          >
            <item.icon className="w-5 h-5" />
            {item.label}
          </button>
        ))}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 space-y-8">
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {stats.map((stat, idx) => (
                <div key={idx} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-6">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center",
                    stat.color === 'indigo' ? "bg-indigo-50 text-indigo-600" :
                    stat.color === 'amber' ? "bg-amber-50 text-amber-600" :
                    stat.color === 'blue' ? "bg-blue-50 text-blue-600" :
                    "bg-green-50 text-green-600"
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
            
            {/* Recent Activity or Charts would go here */}
            <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm text-center py-20">
              <LayoutDashboard className="w-16 h-16 text-slate-100 mx-auto mb-4" />
              <p className="text-slate-400 font-bold">Analytics & Reports coming soon.</p>
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-6">
            {/* Filters & Search */}
            <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
              <div className="relative w-full md:w-96">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search by name or reference..."
                  className="w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                />
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              </div>
              <div className="flex gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                {['all', OrderStatus.SUBMITTED, OrderStatus.READY_TO_PRINT, OrderStatus.PRINTING, OrderStatus.READY_FOR_PICKUP].map(status => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={cn(
                      "px-4 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-all",
                      statusFilter === status ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-500 border-slate-100 hover:border-indigo-200"
                    )}
                  >
                    {status === 'all' ? 'All Orders' : status}
                  </button>
                ))}
              </div>
            </div>

            {/* Orders Table */}
            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Order</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Customer</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Type</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Status</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest">Amount</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-widest text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredOrders.map(order => (
                    <tr key={order.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 font-bold text-xs">
                            #{order.queueNumber}
                          </div>
                          <div>
                            <p className="text-sm font-black text-slate-900">{order.referenceNumber}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">{new Date(order.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-slate-700">{order.customerName}</p>
                        <p className="text-xs text-slate-400">{order.customerContact}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                          order.userType === UserType.REGISTERED ? "bg-purple-100 text-purple-700" : "bg-slate-100 text-slate-700"
                        )}>
                          {order.userType === UserType.REGISTERED ? 'User' : 'Guest'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                          order.orderStatus === OrderStatus.SUBMITTED ? "bg-amber-100 text-amber-700" :
                          order.orderStatus === OrderStatus.READY_TO_PRINT ? "bg-blue-100 text-blue-700" :
                          order.orderStatus === OrderStatus.PRINTING ? "bg-indigo-100 text-indigo-700" :
                          order.orderStatus === OrderStatus.COMPLETED ? "bg-green-100 text-green-700" :
                          "bg-slate-100 text-slate-700"
                        )}>
                          {order.orderStatus}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-slate-900">{formatCurrency(order.estimatedTotal)}</td>
                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="p-2 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        >
                          <Eye className="w-5 h-5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'queue' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { status: OrderStatus.SUBMITTED, label: 'Waiting Review', color: 'amber' },
              { status: OrderStatus.READY_TO_PRINT, label: 'Ready to Print', color: 'blue' },
              { status: OrderStatus.PRINTING, label: 'Currently Printing', color: 'indigo' },
            ].map(col => (
              <div key={col.status} className="space-y-4">
                <div className={cn(
                  "px-4 py-2 rounded-xl flex justify-between items-center",
                  col.color === 'amber' ? "bg-amber-50 text-amber-700" :
                  col.color === 'blue' ? "bg-blue-50 text-blue-700" :
                  "bg-indigo-50 text-indigo-700"
                )}>
                  <span className="text-xs font-black uppercase tracking-widest">{col.label}</span>
                  <span className="text-sm font-black">{orders.filter(o => o.orderStatus === col.status).length}</span>
                </div>
                <div className="space-y-3">
                  {orders.filter(o => o.orderStatus === col.status).map(order => (
                    <div key={order.id} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-3">
                      <div className="flex justify-between items-start">
                        <div className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center text-slate-900 font-black text-xs">
                          #{order.queueNumber}
                        </div>
                        <span className="text-[10px] font-bold text-slate-400">{order.referenceNumber}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-700 truncate">{order.customerName}</p>
                      <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 uppercase">
                        <span>{order.settings.paperSize} • {order.settings.colorMode}</span>
                        <span>{order.pageCount} Pages</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedOrder(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative bg-white w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-[2.5rem] shadow-2xl flex flex-col"
            >
              {/* Modal Header */}
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-black text-xl">
                    #{selectedOrder.queueNumber}
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900">{selectedOrder.referenceNumber}</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Submitted {new Date(selectedOrder.submittedAt).toLocaleString()}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-8 grid grid-cols-1 lg:grid-cols-2 gap-12">
                {/* Left Column: Customer & Submission */}
                <div className="space-y-8">
                  <section className="space-y-4">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <UserIcon className="w-4 h-4" />
                      Customer Details
                    </h4>
                    <div className="bg-slate-50 p-6 rounded-3xl space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-slate-400">
                          <UserIcon className="w-4 h-4" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">{selectedOrder.customerName}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-slate-400">
                          <Phone className="w-4 h-4" />
                        </div>
                        <p className="text-sm font-bold text-slate-700">{selectedOrder.customerContact}</p>
                      </div>
                      {selectedOrder.customerEmail && (
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-slate-400">
                            <Mail className="w-4 h-4" />
                          </div>
                          <p className="text-sm font-bold text-slate-700">{selectedOrder.customerEmail}</p>
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="space-y-4">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      Submission Details
                    </h4>
                    <div className="bg-slate-50 p-6 rounded-3xl space-y-6">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center text-indigo-600 shadow-sm">
                          {selectedOrder.submissionType === SubmissionType.FILE ? <FileText /> :
                           selectedOrder.submissionType === SubmissionType.IMAGE ? <ImageIcon /> :
                           <LinkIcon />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">{selectedOrder.fileName || selectedOrder.fileLink || 'No file name'}</p>
                          <p className="text-xs text-slate-400 font-bold uppercase">{selectedOrder.submissionType}</p>
                        </div>
                        <button className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Pages</p>
                          <p className="text-sm font-black text-slate-700">{selectedOrder.pageCount}</p>
                        </div>
                        <div className="bg-white p-3 rounded-xl border border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">Copies</p>
                          <p className="text-sm font-black text-slate-700">{selectedOrder.settings.copies}</p>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>

                {/* Right Column: Settings & Payment */}
                <div className="space-y-8">
                  <section className="space-y-4">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <Settings className="w-4 h-4" />
                      Print Configuration
                    </h4>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { label: 'Paper Size', value: selectedOrder.settings.paperSize },
                        { label: 'Color Mode', value: selectedOrder.settings.colorMode },
                        { label: 'Print Side', value: selectedOrder.settings.printSide },
                        { label: 'Orientation', value: selectedOrder.settings.orientation },
                        { label: 'Finishing', value: selectedOrder.settings.finishing },
                        { label: 'Layout', value: `${selectedOrder.settings.pagesPerSheet} per sheet` },
                      ].map((item, idx) => (
                        <div key={idx} className="p-3 bg-slate-50 rounded-2xl border border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase">{item.label}</p>
                          <p className="text-xs font-bold text-slate-700">{item.value}</p>
                        </div>
                      ))}
                    </div>
                    {selectedOrder.settings.notes && (
                      <div className="p-4 bg-amber-50 border border-amber-100 rounded-2xl">
                        <p className="text-[10px] font-bold text-amber-600 uppercase mb-1">Special Instructions</p>
                        <p className="text-xs text-amber-800 font-medium">{selectedOrder.settings.notes}</p>
                      </div>
                    )}
                  </section>

                  <section className="space-y-4">
                    <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                      <CreditCard className="w-4 h-4" />
                      Payment & Billing
                    </h4>
                    <div className="bg-indigo-50 p-6 rounded-3xl space-y-4">
                      <div className="flex justify-between items-center">
                        <p className="text-sm font-bold text-indigo-900">Estimated Total</p>
                        <p className="text-2xl font-black text-indigo-600">{formatCurrency(selectedOrder.estimatedTotal)}</p>
                      </div>
                      <div className="flex justify-between items-center pt-4 border-t border-indigo-100">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-indigo-700">Method:</span>
                          <span className="text-xs font-black text-indigo-900 uppercase">{selectedOrder.paymentMethod}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-indigo-700">Status:</span>
                          <span className={cn(
                            "text-[10px] font-black uppercase px-2 py-1 rounded-full",
                            selectedOrder.paymentStatus === PaymentStatus.PAID ? "bg-green-200 text-green-800" : "bg-amber-200 text-amber-800"
                          )}>
                            {selectedOrder.paymentStatus}
                          </span>
                        </div>
                      </div>
                    </div>
                  </section>
                </div>
              </div>

              {/* Modal Footer: Actions */}
              <div className="p-8 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-4 justify-end">
                {selectedOrder.paymentStatus !== PaymentStatus.PAID && (
                  <button
                    onClick={() => handleVerifyPayment(selectedOrder.id)}
                    className="px-6 py-3 bg-green-600 text-white rounded-xl font-bold hover:bg-green-700 transition-colors flex items-center gap-2 shadow-lg shadow-green-100"
                  >
                    <Check className="w-5 h-5" />
                    Verify Payment
                  </button>
                )}
                
                {selectedOrder.orderStatus === OrderStatus.SUBMITTED && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, OrderStatus.READY_TO_PRINT)}
                    className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-lg shadow-indigo-100"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Approve Order
                  </button>
                )}

                {selectedOrder.orderStatus === OrderStatus.READY_TO_PRINT && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, OrderStatus.PRINTING)}
                    className="px-6 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 transition-colors flex items-center gap-2 shadow-lg shadow-blue-100"
                  >
                    <Printer className="w-5 h-5" />
                    Print Now
                  </button>
                )}

                {selectedOrder.orderStatus === OrderStatus.PRINTING && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, OrderStatus.READY_FOR_PICKUP)}
                    className="px-6 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 transition-colors flex items-center gap-2 shadow-lg shadow-purple-100"
                  >
                    <ShoppingBag className="w-5 h-5" />
                    Ready for Pickup
                  </button>
                )}

                {selectedOrder.orderStatus === OrderStatus.READY_FOR_PICKUP && (
                  <button
                    onClick={() => handleUpdateStatus(selectedOrder.id, OrderStatus.COMPLETED)}
                    className="px-6 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-colors flex items-center gap-2"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Complete Order
                  </button>
                )}

                <button
                  onClick={() => handleUpdateStatus(selectedOrder.id, OrderStatus.CANCELLED)}
                  className="px-6 py-3 bg-white border-2 border-red-100 text-red-600 rounded-xl font-bold hover:bg-red-50 transition-colors"
                >
                  Cancel Order
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
