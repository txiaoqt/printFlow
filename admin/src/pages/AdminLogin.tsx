import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Lock, Shield, UserRound } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BrandMark } from '@shared/components/BrandMark';
import { APP_NAME } from '@shared/constants';
import { useApp } from '../store';

export const AdminLogin = () => {
  const { appMode, authLoading, signIn, user } = useApp();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (authLoading) {
    return null;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    const result = await signIn({
      identifier,
      password,
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in right now.');
      return;
    }

    navigate('/');
  };

  return (
    <div className="ui-interaction-page mx-auto flex min-h-[calc(100vh-7rem)] max-w-md items-center px-1 py-8 sm:px-0 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="ui-mobile-surface ui-brand-shadow w-full space-y-6 rounded-[2rem] border border-[var(--site-border)] bg-white p-5 sm:space-y-8 sm:rounded-[2.5rem] sm:p-10"
      >
        <div className="text-center space-y-3">
          <BrandMark
            className="mx-auto h-14 w-14 rounded-2xl sm:h-16 sm:w-16"
            iconClassName="h-7 w-7 sm:h-8 sm:w-8"
          />
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--site-primary-soft)] px-3 py-1 text-xs font-bold uppercase tracking-[0.24em] text-[var(--site-primary)]">
            <Shield className="h-4 w-4" />
            Separate Admin Access
          </div>
          <div className="space-y-2">
            <h1 className="ui-section-title ui-display text-slate-950 sm:text-[2.2rem]">
              {APP_NAME} Admin
            </h1>
            <p className="ui-body-copy text-slate-500">
              Sign in with your admin username and password. Customer accounts cannot enter here.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Admin Username</label>
            <div className="relative">
              <input
                type="text"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className="ui-site-field w-full rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/25 py-3.5 pl-12 pr-4 sm:py-4"
                placeholder="swiftpress admin"
                required
              />
              <UserRound className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Password</label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="ui-site-field w-full rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/25 py-3.5 pl-12 pr-4 sm:py-4"
                placeholder="Enter your admin password"
                required
              />
              <Lock className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            </div>
          </div>

          {error && (
            <div className="ui-label-copy rounded-2xl border border-red-100 bg-red-50 px-4 py-3 font-medium text-red-600">
              {error}
            </div>
          )}

          {appMode === 'unconfigured' && (
            <div className="ui-label-copy rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 font-medium text-amber-700">
              Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` first.
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || appMode === 'unconfigured'}
            className="ui-accent-copy ui-brand-shadow group flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] py-4 text-white transition-colors hover:bg-[var(--site-primary-strong)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Signing In...' : 'Login to Admin'}
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </form>
      </motion.div>
    </div>
  );
};
