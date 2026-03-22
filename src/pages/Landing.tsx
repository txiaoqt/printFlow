import React from 'react';
import { Link } from 'react-router-dom';
import { Printer, Upload, CreditCard, Clock, CheckCircle, ArrowRight, QrCode, FileText, Image as ImageIcon, Link as LinkIcon } from 'lucide-react';
import { motion } from 'motion/react';

export const Landing = () => {
  const steps = [
    { icon: Upload, title: 'Submit File', desc: 'Upload your documents, images, or paste a link.' },
    { icon: FileText, title: 'Configure', desc: 'Choose paper size, color, and finishing options.' },
    { icon: CreditCard, title: 'Pay', desc: 'Pay via Cash at counter or GCash online.' },
    { icon: Clock, title: 'Track', desc: 'Monitor your queue position in real-time.' },
  ];

  const submissionTypes = [
    { icon: FileText, label: 'PDF / DOCX / PPTX' },
    { icon: ImageIcon, label: 'JPG / PNG' },
    { icon: LinkIcon, label: 'Cloud Links' },
  ];

  return (
    <div className="space-y-24 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 text-white px-8 py-20 lg:py-32">
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-96 h-96 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-96 h-96 bg-indigo-900/20 rounded-full blur-3xl" />
        
        <div className="relative max-w-3xl mx-auto text-center space-y-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight">
              Fast, Easy, and Organized <br />
              <span className="text-indigo-200">Print-to-Pickup</span>
            </h1>
            <p className="mt-6 text-lg md:text-xl text-indigo-50/90 max-w-2xl mx-auto leading-relaxed">
              The modern way to handle your printing needs. Whether you're at home or walking into the shop, we've got you covered.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link
              to="/create-order"
              className="w-full sm:w-auto px-8 py-4 bg-white text-indigo-600 rounded-2xl font-bold text-lg hover:bg-indigo-50 transition-all shadow-xl shadow-indigo-900/20 flex items-center justify-center gap-2 group"
            >
              Start Order
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              to="/guest"
              className="w-full sm:w-auto px-8 py-4 bg-indigo-500/20 backdrop-blur-md border border-white/20 text-white rounded-2xl font-bold text-lg hover:bg-indigo-500/30 transition-all flex items-center justify-center gap-2"
            >
              <QrCode className="w-5 h-5" />
              Guest Access
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Process Section */}
      <section className="max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-slate-900">How it Works</h2>
          <p className="mt-4 text-slate-500">Four simple steps to get your documents printed.</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {steps.map((step, idx) => (
            <div key={idx} className="relative group">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="w-16 h-16 bg-white rounded-2xl shadow-lg shadow-slate-200 flex items-center justify-center text-indigo-600 group-hover:scale-110 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300">
                  <step.icon className="w-8 h-8" />
                </div>
                <h3 className="font-bold text-slate-900">{step.title}</h3>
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
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-8">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-full text-sm font-semibold">
            <CheckCircle className="w-4 h-4" />
            Centralized Management
          </div>
          <h2 className="text-4xl font-bold text-slate-900 leading-tight">
            No more manual page counting or repetitive questions.
          </h2>
          <p className="text-lg text-slate-500 leading-relaxed">
            Our system automatically calculates your bill based on your selected settings. Just upload, configure, and we'll handle the rest.
          </p>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {submissionTypes.map((type, idx) => (
              <div key={idx} className="p-4 bg-white border border-slate-100 rounded-2xl flex flex-col items-center gap-2 shadow-sm">
                <type.icon className="w-6 h-6 text-indigo-500" />
                <span className="text-xs font-medium text-slate-600">{type.label}</span>
              </div>
            ))}
          </div>
        </div>
        
        <div className="relative">
          <div className="aspect-square bg-gradient-to-tr from-indigo-100 to-purple-100 rounded-[3rem] overflow-hidden shadow-2xl shadow-indigo-100 p-8">
            <div className="w-full h-full bg-white rounded-2xl shadow-lg border border-slate-100 p-6 space-y-6">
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
          <div className="absolute -bottom-6 -right-6 bg-white p-4 rounded-2xl shadow-xl border border-slate-100 flex items-center gap-4 animate-bounce-slow">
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
