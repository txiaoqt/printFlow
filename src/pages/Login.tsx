import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Lock, Mail, Phone, Printer, Shield, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { ADMIN_USERNAME } from '../constants';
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
    <div className="max-w-md mx-auto py-12 sm:py-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-6 sm:p-10 rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-indigo-100 space-y-8"
      >
        <div className="text-center space-y-2">
          <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white mx-auto shadow-lg shadow-indigo-200 mb-6">
            <Printer className="w-8 h-8" />
          </div>
          <h2 className="text-3xl font-black text-slate-900">Welcome Back</h2>
          <p className="text-slate-500 font-medium">
            Sign in as a customer or admin to continue in PrintFlow.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-2">
          <button
            type="button"
            onClick={() => setMode('customer')}
            className={`rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
              mode === 'customer' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Customer
          </button>
          <button
            type="button"
            onClick={() => setMode('admin')}
            className={`rounded-xl px-4 py-3 text-sm font-bold transition-colors ${
              mode === 'admin' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'
            }`}
          >
            Admin
          </button>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">
              {mode === 'admin' ? 'Username' : 'Email Address'}
            </label>
            <div className="relative">
              <input
                type={mode === 'admin' ? 'text' : 'email'}
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder={mode === 'admin' ? 'printflow admin' : 'your@email.com'}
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
            <label className="text-sm font-bold text-slate-700">Password</label>
            <div className="relative">
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full pl-12 pr-4 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="Enter your password"
                required
              />
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          )}

          {appMode === 'unconfigured' && (
            <div className="rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
              Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` first. The app now loads data
              only from Supabase.
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || appMode === 'unconfigured'}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 group disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Signing In...' : `Login as ${mode === 'admin' ? 'Admin' : 'Customer'}`}
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        <div className="text-center pt-4 border-t border-slate-100">
          <p className="text-sm text-slate-500 font-medium">
            Don&apos;t have an account?{' '}
            <Link to="/register" className="text-indigo-600 font-bold hover:underline">
              Register Now
            </Link>
          </p>
        </div>
      </motion.div>

      <div className="mt-6 p-4 bg-indigo-50 rounded-2xl text-center">
        <p className="text-xs text-indigo-700 font-medium">
          Admin username: <span className="font-bold">{ADMIN_USERNAME}</span>
        </p>
      </div>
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
      setSuccess('Check your email to confirm your account, then log in to PrintFlow.');
      return;
    }

    navigate('/dashboard');
  };

  return (
    <div className="max-w-md mx-auto py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white p-6 sm:p-10 rounded-[2.5rem] border border-slate-100 shadow-2xl shadow-indigo-100 space-y-8"
      >
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-black text-slate-900">Join PrintFlow</h2>
          <p className="text-slate-500 font-medium">Create an account to track orders easily.</p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Full Name</label>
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
            <label className="text-sm font-bold text-slate-700">Email Address</label>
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
            <label className="text-sm font-bold text-slate-700">Contact Number</label>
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
            <label className="text-sm font-bold text-slate-700">Password</label>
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
            <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting || appMode === 'unconfigured'}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100 flex items-center justify-center gap-2 group mt-4 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating Account...' : 'Register'}
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          </button>
        </form>

        <div className="text-center pt-4 border-t border-slate-100">
          <p className="text-sm text-slate-500 font-medium">
            Already have an account?{' '}
            <Link to="/login" className="text-indigo-600 font-bold hover:underline">
              Login Now
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};
