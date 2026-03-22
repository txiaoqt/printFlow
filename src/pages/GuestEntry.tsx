import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QrCode, ArrowRight, Printer, Info, UserCheck } from 'lucide-react';
import { motion } from 'motion/react';

export const GuestEntry = () => {
  const navigate = useNavigate();

  return (
    <div className="max-w-md mx-auto py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white p-10 rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-indigo-100 space-y-10 text-center"
      >
        <div className="space-y-6">
          <div className="w-20 h-20 bg-indigo-50 rounded-3xl flex items-center justify-center text-indigo-600 mx-auto shadow-inner">
            <QrCode className="w-10 h-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-slate-900">Walk-in Customer</h2>
            <p className="text-slate-500 font-medium">No account needed. Submit your print request here and get a queue number.</p>
          </div>
        </div>

        <div className="bg-indigo-50 p-6 rounded-2xl flex items-start gap-4 text-left">
          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-indigo-600 shrink-0 shadow-sm">
            <Info className="w-5 h-5" />
          </div>
          <p className="text-xs text-indigo-700 leading-relaxed font-medium">
            By continuing as a guest, you'll receive a reference number to track your order. We recommend saving it or taking a screenshot.
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={() => navigate('/create-order')}
            className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-bold text-lg hover:bg-indigo-700 transition-colors shadow-xl shadow-indigo-100 flex items-center justify-center gap-3 group"
          >
            Start as Guest
            <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
          </button>
          
          <div className="flex items-center gap-4 py-2">
            <div className="h-px bg-slate-100 flex-1" />
            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">OR</span>
            <div className="h-px bg-slate-100 flex-1" />
          </div>

          <Link
            to="/login"
            className="w-full py-4 bg-white border-2 border-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-3"
          >
            <UserCheck className="w-5 h-5" />
            Login to Account
          </Link>
        </div>

        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
          Fast • Easy • Organized
        </p>
      </motion.div>
    </div>
  );
};
