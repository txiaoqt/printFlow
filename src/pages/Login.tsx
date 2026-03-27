import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Lock, Mail, Phone, Shield, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { APP_NAME } from '../constants';
import { useApp } from '../store';
import { LoginMode } from '../types';

export const Login = () => {
  const { appMode, signIn } = useApp();
  const navigate = useNavigate();
  const [mode, setMode] = useState<LoginMode>('customer');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    const result = await signIn({
      identifier,
      mode,
      password,
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to sign in right now.');
      return;
    }

    navigate(result.role === 'admin' ? '/admin' : '/dashboard');
  };

  return (
    <div className="ui-interaction-page mx-auto max-w-md px-1 py-8 sm:px-0 sm:py-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="ui-mobile-surface space-y-6 rounded-[2rem] border border-slate-100 bg-white p-5 shadow-2xl shadow-indigo-100 sm:space-y-8 sm:rounded-[2.5rem] sm:p-10"
      >
        <div className="text-center space-y-2">
          <BrandMark
            className="mx-auto mb-5 h-14 w-14 rounded-2xl sm:mb-6 sm:h-16 sm:w-16"
            iconClassName="h-7 w-7 sm:h-8 sm:w-8"
          />
          <h2 className="ui-section-title ui-display text-slate-900 sm:text-[2.3rem]">Welcome Back</h2>
          <p className="ui-body-copy text-slate-500">
            Sign in as a customer or admin to continue in {APP_NAME}.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-2">
          <button
            type="button"
            onClick={() => setMode('customer')}
            className={`ui-accent-copy rounded-xl px-4 py-3 text-base transition-colors ${
              mode === 'customer' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Customer
          </button>
          <button
            type="button"
            onClick={() => setMode('admin')}
            className={`ui-accent-copy rounded-xl px-4 py-3 text-base transition-colors ${
              mode === 'admin' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Admin
          </button>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">
              {mode === 'admin' ? 'Username' : 'Email Address'}
            </label>
            <div className="relative">
              <input
                type={mode === 'admin' ? 'text' : 'email'}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 outline-none transition-all focus:ring-2 focus:ring-indigo-500 sm:py-4"
                placeholder={mode === 'admin' ? 'admin username' : 'your@email.com'}
                required
              />
              {mode === 'admin' ? (
                <Shield className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              ) : (
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Password</label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3.5 pl-12 pr-4 outline-none transition-all focus:ring-2 focus:ring-indigo-500 sm:py-4"
                placeholder="Enter your password"
                required
              />
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            </div>
          </div>

          {error && (
            <div className="ui-label-copy rounded-2xl border border-red-100 bg-red-50 px-4 py-3 font-medium text-red-600">
              {error}
            </div>
          )}

          {appMode === 'unconfigured' && (
            <div className="ui-label-copy rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 font-medium text-amber-700">
              Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` first. The app now loads data
              only from Supabase.
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || appMode === 'unconfigured'}
            className="ui-accent-copy group flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-4 text-white shadow-lg shadow-indigo-100 transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Signing In...' : `Login as ${mode === 'admin' ? 'Admin' : 'Customer'}`}
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        <div className="text-center pt-4 border-t border-slate-100">
          <p className="ui-secondary-copy text-slate-500 font-medium">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="ui-accent-copy text-indigo-600 hover:underline">
              Register Now
            </Link>
          </p>
        </div>
      </motion.div>

    </div>
  );
};

export const Register = () => {
  const { appMode, register } = useApp();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    contact: '',
    email: '',
    name: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    const result = await register(formData);
    setIsSubmitting(false);

    if (!result.ok) {
      setError(result.error ?? 'Unable to register right now.');
      return;
    }

    if (result.needsEmailConfirmation) {
      setSuccess(`Check your email to confirm your account, then log in to ${APP_NAME}.`);
      return;
    }

    navigate('/dashboard');
  };

  return (
    <div className="ui-interaction-page mx-auto max-w-md px-1 py-8 sm:px-0 sm:py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="ui-mobile-surface space-y-6 rounded-[2rem] border border-slate-100 bg-white p-5 shadow-2xl shadow-indigo-100 sm:space-y-8 sm:rounded-[2.5rem] sm:p-10"
      >
        <div className="text-center space-y-2">
          <h2 className="ui-section-title ui-display text-slate-900 sm:text-[2.3rem]">Join {APP_NAME}</h2>
          <p className="ui-body-copy text-slate-500">
            Create an account to track orders easily.
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Full Name</label>
            <div className="relative">
              <input
                type="text"
                value={formData.name}
                onChange={(event) =>
                  setFormData((prev) => ({ ...prev, name: event.target.value }))
                }
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="John Doe"
                required
              />
              <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Email Address</label>
            <div className="relative">
              <input
                type="email"
                value={formData.email}
                onChange={(event) =>
                  setFormData((prev) => ({ ...prev, email: event.target.value }))
                }
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="your@email.com"
                required
              />
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Contact Number</label>
            <div className="relative">
              <input
                type="text"
                value={formData.contact}
                onChange={(event) =>
                  setFormData((prev) => ({ ...prev, contact: event.target.value }))
                }
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="09XXXXXXXXX"
                required
              />
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="ui-label-copy font-bold text-slate-700">Password</label>
            <div className="relative">
              <input
                type="password"
                value={formData.password}
                onChange={(event) =>
                  setFormData((prev) => ({ ...prev, password: event.target.value }))
                }
                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="Create a password"
                required
              />
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            </div>
          </div>

          {error && (
            <div className="ui-label-copy rounded-2xl border border-red-100 bg-red-50 px-4 py-3 font-medium text-red-600">
              {error}
            </div>
          )}

          {success && (
            <div className="ui-label-copy rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 font-medium text-emerald-700">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || appMode === 'unconfigured'}
            className="ui-accent-copy mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-4 text-white shadow-lg shadow-indigo-100 transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating Account...' : 'Register'}
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        <div className="text-center pt-4 border-t border-slate-100">
          <p className="ui-secondary-copy text-slate-500 font-medium">
            Already have an account?{' '}
            <Link to="/login" className="ui-accent-copy text-indigo-600 hover:underline">
              Login Now
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};
