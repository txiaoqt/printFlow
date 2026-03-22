import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, ImageIcon, Link as LinkIcon, FileText, Info, CheckCircle, CreditCard, Wallet, ChevronRight, ChevronLeft, Trash2, Plus, Minus, User, Settings } from 'lucide-react';
import { useApp } from '../store';
import { PaperSize, ColorMode, PrintSide, Orientation, FinishingOption, SubmissionType, UserType, OrderStatus, PaymentStatus } from '../types';
import { calculateEstimate } from '../constants';
import { cn, formatCurrency } from '../utils';
import { motion, AnimatePresence } from 'motion/react';

export const CreateOrder = () => {
  const { user, addOrder } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  
  // Form State
  const [customerInfo, setCustomerInfo] = useState({
    name: user?.name || '',
    email: user?.email || '',
    contact: user?.contact || '',
  });
  
  const [submission, setSubmission] = useState<{
    type: SubmissionType;
    file?: File;
    link?: string;
    note?: string;
    pageCount: number;
    fileName?: string;
  }>({
    type: SubmissionType.FILE,
    pageCount: 1,
  });

  const [settings, setSettings] = useState({
    paperSize: PaperSize.A4,
    colorMode: ColorMode.BW,
    printSide: PrintSide.SINGLE,
    copies: 1,
    pageRange: 'All',
    orientation: Orientation.PORTRAIT,
    pagesPerSheet: 1,
    finishing: FinishingOption.NONE,
    notes: '',
  });

  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'GCash'>('Cash');
  const [paymentProof, setPaymentProof] = useState<File | null>(null);

  const estimate = calculateEstimate(
    submission.pageCount,
    settings.copies,
    settings.paperSize,
    settings.colorMode,
    settings.printSide,
    settings.finishing
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSubmission(prev => ({
        ...prev,
        file,
        fileName: file.name,
        // Mock page count detection
        pageCount: Math.floor(Math.random() * 20) + 1,
      }));
    }
  };

  const handleSubmit = () => {
    const newOrder = addOrder({
      customerName: customerInfo.name,
      customerEmail: customerInfo.email,
      customerContact: customerInfo.contact,
      userType: user ? UserType.REGISTERED : UserType.GUEST,
      submissionType: submission.type,
      fileName: submission.fileName,
      fileLink: submission.link,
      pageCount: submission.pageCount,
      settings,
      estimatedTotal: estimate,
      paymentMethod,
      paymentStatus: paymentMethod === 'GCash' ? PaymentStatus.PENDING_VERIFICATION : PaymentStatus.UNPAID,
      orderStatus: OrderStatus.SUBMITTED,
    });
    
    navigate('/confirmation', { state: { order: newOrder } });
  };

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center gap-4 mb-12">
      {[1, 2, 3].map((s) => (
        <React.Fragment key={s}>
          <div className={cn(
            "w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all",
            step === s ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200 scale-110" : 
            step > s ? "bg-green-500 text-white" : "bg-slate-200 text-slate-500"
          )}>
            {step > s ? <CheckCircle className="w-6 h-6" /> : s}
          </div>
          {s < 3 && <div className={cn("w-12 h-1 rounded-full", step > s ? "bg-green-500" : "bg-slate-200")} />}
        </React.Fragment>
      ))}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto">
      {renderStepIndicator()}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-8"
              >
                {/* Customer Info */}
                <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-6">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <User className="w-5 h-5 text-indigo-500" />
                    Customer Information
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-600">Full Name</label>
                      <input
                        type="text"
                        value={customerInfo.name}
                        onChange={e => setCustomerInfo(prev => ({ ...prev, name: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="Enter your name"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-slate-600">Contact Number</label>
                      <input
                        type="text"
                        value={customerInfo.contact}
                        onChange={e => setCustomerInfo(prev => ({ ...prev, contact: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="09XXXXXXXXX"
                      />
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-sm font-semibold text-slate-600">Email Address (Optional)</label>
                      <input
                        type="email"
                        value={customerInfo.email}
                        onChange={e => setCustomerInfo(prev => ({ ...prev, email: e.target.value }))}
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="your@email.com"
                      />
                    </div>
                  </div>
                </section>

                {/* Submission Method */}
                <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-6">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Upload className="w-5 h-5 text-indigo-500" />
                    Submission Method
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                      { type: SubmissionType.FILE, icon: FileText, label: 'File' },
                      { type: SubmissionType.IMAGE, icon: ImageIcon, label: 'Image' },
                      { type: SubmissionType.LINK, icon: LinkIcon, label: 'Link' },
                      { type: SubmissionType.NOTE, icon: Info, label: 'Note' },
                    ].map((item) => (
                      <button
                        key={item.type}
                        onClick={() => setSubmission(prev => ({ ...prev, type: item.type }))}
                        className={cn(
                          "p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all",
                          submission.type === item.type 
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-md" 
                            : "border-slate-100 hover:border-indigo-200 text-slate-500"
                        )}
                      >
                        <item.icon className="w-6 h-6" />
                        <span className="text-xs font-bold">{item.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="mt-6">
                    {submission.type === SubmissionType.FILE || submission.type === SubmissionType.IMAGE ? (
                      <div className="relative group">
                        <input
                          type="file"
                          onChange={handleFileChange}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                          accept={submission.type === SubmissionType.FILE ? ".pdf,.docx,.pptx" : "image/*"}
                        />
                        <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center group-hover:border-indigo-400 transition-colors">
                          {submission.fileName ? (
                            <div className="flex items-center justify-center gap-3 text-indigo-600 font-bold">
                              <FileText className="w-8 h-8" />
                              <div className="text-left">
                                <p className="text-sm truncate max-w-[200px]">{submission.fileName}</p>
                                <p className="text-xs text-slate-400 font-medium">{submission.pageCount} pages detected</p>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="w-12 h-12 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600 mx-auto">
                                <Upload className="w-6 h-6" />
                              </div>
                              <p className="text-sm font-bold text-slate-700">Click or drag to upload</p>
                              <p className="text-xs text-slate-400">
                                {submission.type === SubmissionType.FILE ? "PDF, DOCX, PPTX supported" : "JPG, PNG supported"}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : submission.type === SubmissionType.LINK ? (
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-600">Paste Document Link</label>
                        <input
                          type="url"
                          value={submission.link}
                          onChange={e => setSubmission(prev => ({ ...prev, link: e.target.value }))}
                          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none"
                          placeholder="Google Drive, Dropbox, etc."
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label className="text-sm font-semibold text-slate-600">Special Note</label>
                        <textarea
                          value={submission.note}
                          onChange={e => setSubmission(prev => ({ ...prev, note: e.target.value }))}
                          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
                          placeholder="Describe your request..."
                        />
                      </div>
                    )}
                  </div>
                </section>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-8"
              >
                <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-8">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Settings className="w-5 h-5 text-indigo-500" />
                    Print Configuration
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Paper Size */}
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-slate-700">Paper Size</label>
                      <div className="grid grid-cols-3 gap-2">
                        {Object.values(PaperSize).map(size => (
                          <button
                            key={size}
                            onClick={() => setSettings(prev => ({ ...prev, paperSize: size }))}
                            className={cn(
                              "py-2 rounded-xl text-xs font-bold border transition-all",
                              settings.paperSize === size ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-500 border-slate-100 hover:border-indigo-200"
                            )}
                          >
                            {size}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Color Mode */}
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-slate-700">Color Mode</label>
                      <div className="flex gap-2">
                        {[ColorMode.BW, ColorMode.COLORED].map(mode => (
                          <button
                            key={mode}
                            onClick={() => setSettings(prev => ({ ...prev, colorMode: mode }))}
                            className={cn(
                              "flex-1 py-2 rounded-xl text-xs font-bold border transition-all",
                              settings.colorMode === mode ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-500 border-slate-100 hover:border-indigo-200"
                            )}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Print Side */}
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-slate-700">Print Side</label>
                      <div className="flex gap-2">
                        {[PrintSide.SINGLE, PrintSide.DOUBLE].map(side => (
                          <button
                            key={side}
                            onClick={() => setSettings(prev => ({ ...prev, printSide: side }))}
                            className={cn(
                              "flex-1 py-2 rounded-xl text-xs font-bold border transition-all",
                              settings.printSide === side ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-500 border-slate-100 hover:border-indigo-200"
                            )}
                          >
                            {side === PrintSide.SINGLE ? "Single" : "Back-to-Back"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Copies */}
                    <div className="space-y-3">
                      <label className="text-sm font-bold text-slate-700">Number of Copies</label>
                      <div className="flex items-center gap-4 bg-slate-50 p-2 rounded-xl w-fit">
                        <button
                          onClick={() => setSettings(prev => ({ ...prev, copies: Math.max(1, prev.copies - 1) }))}
                          className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-indigo-600"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-lg font-bold w-8 text-center">{settings.copies}</span>
                        <button
                          onClick={() => setSettings(prev => ({ ...prev, copies: prev.copies + 1 }))}
                          className="w-8 h-8 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-600 hover:text-indigo-600"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Finishing */}
                    <div className="md:col-span-2 space-y-3">
                      <label className="text-sm font-bold text-slate-700">Finishing Options</label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {Object.values(FinishingOption).map(opt => (
                          <button
                            key={opt}
                            onClick={() => setSettings(prev => ({ ...prev, finishing: opt }))}
                            className={cn(
                              "py-2 rounded-xl text-xs font-bold border transition-all",
                              settings.finishing === opt ? "bg-indigo-600 text-white border-indigo-600" : "bg-white text-slate-500 border-slate-100 hover:border-indigo-200"
                            )}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-bold text-slate-700">Additional Notes</label>
                    <textarea
                      value={settings.notes}
                      onChange={e => setSettings(prev => ({ ...prev, notes: e.target.value }))}
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
                      placeholder="Any special instructions?"
                    />
                  </div>
                </section>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-8"
              >
                <section className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-8">
                  <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-indigo-500" />
                    Payment Method
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      onClick={() => setPaymentMethod('Cash')}
                      className={cn(
                        "p-6 rounded-2xl border-2 flex flex-col items-center gap-4 transition-all",
                        paymentMethod === 'Cash' ? "border-indigo-600 bg-indigo-50" : "border-slate-100 hover:border-indigo-200"
                      )}
                    >
                      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", paymentMethod === 'Cash' ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500")}>
                        <Wallet className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-slate-900">Cash at Counter</p>
                        <p className="text-xs text-slate-500 mt-1">Pay upon approval or pickup</p>
                      </div>
                    </button>

                    <button
                      onClick={() => setPaymentMethod('GCash')}
                      className={cn(
                        "p-6 rounded-2xl border-2 flex flex-col items-center gap-4 transition-all",
                        paymentMethod === 'GCash' ? "border-indigo-600 bg-indigo-50" : "border-slate-100 hover:border-indigo-200"
                      )}
                    >
                      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", paymentMethod === 'GCash' ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500")}>
                        <CreditCard className="w-6 h-6" />
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-slate-900">GCash Online</p>
                        <p className="text-xs text-slate-500 mt-1">Pay now for faster processing</p>
                      </div>
                    </button>
                  </div>

                  {paymentMethod === 'GCash' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="bg-blue-50 rounded-2xl p-6 space-y-6"
                    >
                      <div className="flex flex-col md:flex-row items-center gap-6">
                        <div className="w-32 h-32 bg-white p-2 rounded-xl shadow-sm">
                          <img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=GCash-09123456789" alt="GCash QR" className="w-full h-full" />
                        </div>
                        <div className="space-y-2 text-center md:text-left">
                          <p className="text-sm font-bold text-blue-900">Scan to Pay</p>
                          <p className="text-2xl font-black text-blue-600">{formatCurrency(estimate)}</p>
                          <p className="text-xs text-blue-700 font-medium">Account: PrintFlow Shop (0912 345 6789)</p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        <label className="text-sm font-bold text-blue-900">Upload Proof of Payment</label>
                        <div className="relative group">
                          <input
                            type="file"
                            onChange={e => setPaymentProof(e.target.files?.[0] || null)}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                            accept="image/*"
                          />
                          <div className="bg-white border-2 border-dashed border-blue-200 rounded-xl p-4 text-center group-hover:border-blue-400 transition-colors">
                            {paymentProof ? (
                              <p className="text-sm font-bold text-blue-600 truncate">{paymentProof.name}</p>
                            ) : (
                              <p className="text-sm text-blue-400 font-medium">Click to upload screenshot</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </section>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex justify-between pt-8">
            <button
              onClick={() => step > 1 ? setStep(step - 1) : navigate('/')}
              className="px-6 py-3 rounded-xl font-bold text-slate-600 hover:bg-slate-100 transition-colors flex items-center gap-2"
            >
              <ChevronLeft className="w-5 h-5" />
              {step === 1 ? 'Cancel' : 'Back'}
            </button>
            <button
              onClick={() => step < 3 ? setStep(step + 1) : handleSubmit()}
              disabled={step === 1 && (!customerInfo.name || !customerInfo.contact || (!submission.fileName && !submission.link && !submission.note))}
              className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {step === 3 ? 'Submit Order' : 'Next Step'}
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sidebar Summary */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm sticky top-24">
            <h4 className="font-bold text-slate-900 mb-6 pb-4 border-b border-slate-100">Billing Summary</h4>
            
            <div className="space-y-4 mb-8">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Pages ({submission.pageCount})</span>
                <span className="font-semibold text-slate-900">{formatCurrency(submission.pageCount * 2)}</span>
              </div>
              {settings.colorMode === ColorMode.COLORED && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Color Surcharge</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(submission.pageCount * 5)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Copies ({settings.copies})</span>
                <span className="font-semibold text-slate-900">x{settings.copies}</span>
              </div>
              {settings.finishing !== FinishingOption.NONE && (
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">{settings.finishing} Fee</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(20)}</span>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-medium">Estimated Total</span>
                <span className="text-2xl font-black text-indigo-600">{formatCurrency(estimate)}</span>
              </div>
              <p className="text-[10px] text-slate-400 text-center uppercase tracking-wider font-bold">
                * Final price subject to staff review
              </p>
            </div>
          </div>

          <div className="bg-indigo-50 p-4 rounded-2xl flex items-start gap-3">
            <Info className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
            <p className="text-xs text-indigo-700 leading-relaxed">
              Your order will be assigned a queue number immediately after submission. You can track its progress in real-time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
