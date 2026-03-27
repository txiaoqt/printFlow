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
    <div className="ui-interaction-page mx-auto max-w-md px-1 py-8 sm:px-0 sm:py-20">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="ui-mobile-surface space-y-6 rounded-[2rem] border border-[var(--site-border)] bg-white p-5 text-center shadow-[0_24px_70px_-40px_rgba(53,106,246,0.35)] sm:space-y-10 sm:rounded-[2.5rem] sm:p-10"
      >
        <div className="space-y-5 sm:space-y-6">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[1.35rem] bg-[var(--site-primary-soft)] text-[var(--site-primary)] shadow-inner sm:h-20 sm:w-20 sm:rounded-3xl">
            <QrCode className="h-8 w-8 sm:h-10 sm:w-10" />
          </div>
          <div className="space-y-2">
            <h2 className="ui-section-title text-slate-900 sm:text-[2.3rem]">Walk-in Customer</h2>
            <p className="ui-body-copy text-slate-500">
              No account needed. Submit your print request here and get a queue number.
            </p>
          </div>
        </div>

        <div className="ui-mobile-card-lg flex items-start gap-3 rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/70 p-4 text-left sm:gap-4 sm:p-6">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[var(--site-primary)] shadow-sm shadow-blue-50">
            <Info className="h-5 w-5" />
          </div>
          <p className="ui-secondary-copy font-medium text-[var(--site-primary-strong)]">
            Your reference number will be saved on this device automatically so you can still track
            your order even if you forget to screenshot it.
          </p>
        </div>

        <div className="space-y-4">
          <button
            onClick={() => navigate('/create-order')}
            className="ui-accent-copy group flex w-full items-center justify-center gap-3 rounded-2xl bg-[var(--site-primary)] py-4 text-base text-white shadow-xl shadow-blue-100 transition-colors hover:bg-[var(--site-primary-strong)] sm:py-5 sm:text-lg"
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
            className="ui-accent-copy flex w-full items-center justify-center gap-3 rounded-2xl border-2 border-[var(--site-border)] bg-white py-4 text-base text-slate-600 transition-colors hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]"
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
