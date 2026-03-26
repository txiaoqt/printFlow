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
    <div className="mx-auto max-w-md py-8 sm:py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="space-y-6 rounded-[2rem] border border-slate-100 bg-white p-5 text-center shadow-2xl shadow-indigo-100 sm:space-y-10 sm:rounded-[2.5rem] sm:p-10"
      >
        <div className="space-y-5 sm:space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.35rem] bg-indigo-50 text-indigo-600 shadow-inner sm:h-20 sm:w-20 sm:rounded-3xl">
            <QrCode className="h-8 w-8 sm:h-10 sm:w-10" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">Walk-in Customer</h2>
            <p className="text-sm font-medium text-slate-500 sm:text-base">
              No account needed. Submit your print request here and get a queue number.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl bg-indigo-50 p-4 text-left sm:gap-4 sm:p-6">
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
            className="group flex w-full items-center justify-center gap-3 rounded-2xl bg-indigo-600 py-4 text-base font-bold text-white shadow-xl shadow-indigo-100 transition-colors hover:bg-indigo-700 sm:py-5 sm:text-lg"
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
            className="flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-slate-100 bg-white py-4 text-sm font-bold text-slate-600 transition-colors hover:bg-slate-50 sm:text-base"
          >
            <UserCheck className="h-5 w-5" />
            Login to Account
          </Link>
        </div>

        <p className="text-[9px] font-bold uppercase tracking-widest text-slate-400 sm:text-[10px]">
          Fast | Easy | Organized
        </p>
      </motion.div>
    </div>
  );
};
