import React from 'react';
import { Link } from 'react-router-dom';
import { Printer, Upload, CreditCard, Clock, CheckCircle, ArrowRight, QrCode, FileText, Image as ImageIcon, Link as LinkIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { useApp } from '../store';

export const Landing = () => {
  const { user } = useApp();
  const steps = [
    { icon: Upload, title: 'Submit File', desc: 'Upload your documents, images, or paste a link.' },
    { icon: FileText, title: 'Configure', desc: 'Choose paper size, color, and finishing options.' },
    { icon: CreditCard, title: 'Pay', desc: 'Pay via Cash at counter or GCash online.' },
    { icon: Clock, title: 'Track', desc: 'Monitor your order progress online.' },
  ];

  const submissionTypes = [
    { icon: FileText, label: 'PDF / DOCX / PPTX' },
    { icon: ImageIcon, label: 'JPG / PNG' },
    { icon: LinkIcon, label: 'Cloud Links' },
  ];

  return (
    <div className="space-y-12 pb-12 sm:space-y-24 sm:pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 px-4 py-12 text-white sm:rounded-3xl sm:px-8 sm:py-20 lg:py-32">
        <div className="absolute right-0 top-0 -mr-20 -mt-20 h-72 w-72 rounded-full bg-white/10 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute bottom-0 left-0 -mb-20 -ml-20 h-72 w-72 rounded-full bg-indigo-900/20 blur-3xl sm:h-96 sm:w-96" />
        
        <div className="relative mx-auto max-w-3xl space-y-5 text-center sm:space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-5xl md:text-6xl">
              Fast, Easy, and Organized <br />
              <span className="text-indigo-200">Print-to-Pickup</span>
            </h1>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-indigo-50/90 sm:mt-6 sm:text-xl">
              The modern way to handle your printing needs. Whether you're at home or walking into the shop, we've got you covered.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center sm:gap-4"
          >
            <Link
              to="/create-order"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-base font-bold text-indigo-600 shadow-xl shadow-indigo-900/20 transition-all hover:bg-indigo-50 sm:w-auto sm:px-8 sm:py-4 sm:text-lg"
            >
              Start Order
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            {!user && (
              <Link
                to="/guest"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-indigo-500/20 px-5 py-3 text-base font-bold text-white transition-all hover:bg-indigo-500/30 sm:w-auto sm:px-8 sm:py-4 sm:text-lg"
              >
                <QrCode className="w-5 h-5" />
                Guest Access
              </Link>
            )}
          </motion.div>
        </div>
      </section>

      {/* Process Section */}
      <section className="mx-auto max-w-5xl">
        <div className="mb-8 text-center sm:mb-16">
          <h2 className="text-2xl font-bold text-slate-900 sm:text-3xl">How it Works</h2>
          <p className="mt-3 text-sm text-slate-500 sm:mt-4 sm:text-base">Four simple steps to get your documents printed.</p>
        </div>
        
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-4 md:gap-8">
          {steps.map((step, idx) => (
            <div key={idx} className="relative group">
              <div className="flex flex-col items-center space-y-3 text-center sm:space-y-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-lg shadow-slate-200 transition-all duration-300 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white sm:h-16 sm:w-16">
                  <step.icon className="h-7 w-7 sm:h-8 sm:w-8" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 sm:text-base">{step.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{step.desc}</p>
              </div>
              {idx < steps.length - 1 && (
                <div className="hidden md:block absolute top-8 left-[calc(50%+2rem)] w-[calc(100%-4rem)] h-px border-t-2 border-dashed border-slate-200" />
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Features Section */}
      <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="space-y-5 sm:space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 sm:px-4 sm:py-2 sm:text-sm">
            <CheckCircle className="w-4 h-4" />
            Centralized Management
          </div>
          <h2 className="text-2xl font-bold leading-tight text-slate-900 sm:text-4xl">
            No more manual price lookups or repetitive questions.
          </h2>
          <p className="text-sm leading-relaxed text-slate-500 sm:text-lg">
            PrintFlow calculates your bill from your submitted page count and the live settings
            stored in Supabase. Just upload, configure, and we&apos;ll handle the rest.
          </p>
          
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {submissionTypes.map((type, idx) => (
              <div key={idx} className="flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-white p-3 text-center shadow-sm sm:p-4">
                <type.icon className="h-5 w-5 text-indigo-500 sm:h-6 sm:w-6" />
                <span className="text-[11px] font-medium leading-tight text-slate-600 sm:text-xs">{type.label}</span>
              </div>
            ))}
          </div>
        </div>
        
        <div className="relative">
          <div className="aspect-square overflow-hidden rounded-[2rem] bg-gradient-to-tr from-indigo-100 to-purple-100 p-4 shadow-2xl shadow-indigo-100 sm:rounded-[3rem] sm:p-8">
            <div className="h-full w-full space-y-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-lg sm:space-y-6 sm:p-6">
              <div className="flex items-center justify-between">
                <div className="h-4 w-24 bg-slate-100 rounded-full" />
                <div className="h-8 w-8 bg-indigo-50 rounded-lg" />
              </div>
              <div className="space-y-3">
                <div className="h-10 w-full bg-slate-50 rounded-xl" />
                <div className="h-10 w-full bg-slate-50 rounded-xl" />
                <div className="h-10 w-full bg-slate-50 rounded-xl" />
              </div>
              <div className="pt-4 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <div className="h-4 w-20 bg-slate-100 rounded-full" />
                  <div className="h-6 w-16 bg-indigo-100 rounded-full" />
                </div>
              </div>
            </div>
          </div>
          {/* Floating Badge */}
          <div className="absolute -bottom-3 right-3 hidden items-center gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-xl md:flex">
            <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center text-green-600">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400 font-medium">Queue Status</p>
              <p className="text-sm font-bold text-slate-900">Ready for Pickup</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
