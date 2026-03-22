import React from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Info, QrCode, UserCheck } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../store';

export const GuestEntry = () => {
  const { authLoading, isAdmin, user } = useApp();
  const navigate = useNavigate();

  if (authLoading) {
    return null;
  }

  if (user) {
    return <Navigate to={isAdmin ? '/admin' : '/create-order'} replace />;
  }

  return (
    <div className="max-w-md mx-auto py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="space-y-10 rounded-[2.5rem] border border-slate-100 bg-white p-10 text-center shadow-2xl shadow-indigo-100"
      >
        <div className="space-y-6">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-indigo-50 text-indigo-600 shadow-inner">
            <QrCode className="h-10 w-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-3xl font-black text-slate-900">Walk-in Customer</h2>
            <p className="font-medium text-slate-500">
              No account needed. Submit your print request here and get a queue number.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4 rounded-2xl bg-indigo-50 p-6 text-left">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-sm">
            <Info className="h-5 w-5" />
          </div>
          <p className="text-xs font-medium leading-relaxed text-indigo-700">
            Your reference number will be saved on this device automatically so you can still track
            your order even if you forget to screenshot it.
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={() => navigate('/create-order')}
            className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-indigo-600 py-5 text-lg font-bold text-white shadow-xl shadow-indigo-100 transition-colors hover:bg-indigo-700"
          >
            Start as Guest
            <ArrowRight className="h-6 w-6 transition-transform group-hover:translate-x-1" />
          </button>

          <div className="flex items-center gap-4 py-2">
            <div className="h-px flex-1 bg-slate-100" />
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">or</span>
            <div className="h-px flex-1 bg-slate-100" />
          </div>

          <Link
            to="/login"
            className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-100 bg-white py-4 font-bold text-slate-600 transition-colors hover:bg-slate-50"
          >
            <UserCheck className="h-5 w-5" />
            Login to Account
          </Link>
        </div>

        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Fast | Easy | Organized
        </p>
      </motion.div>
    </div>
  );
};
