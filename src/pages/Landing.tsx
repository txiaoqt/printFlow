import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle,
  Clock,
  FileText,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Link as LinkIcon,
  Printer,
  QrCode,
  Shield,
  Upload,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { APP_NAME } from '../constants';
import { useApp } from '../store';

const steps = [
  {
    icon: Upload,
    title: 'Submit File',
    desc: 'Upload documents, images, or cloud links before arriving at the shop.',
  },
  {
    icon: FileText,
    title: 'Auto Scan',
    desc: 'Page count and color distribution are analyzed automatically for faster pricing.',
  },
  {
    icon: LayoutDashboard,
    title: 'Review Setup',
    desc: 'Confirm your print settings and pricing before the order moves forward.',
  },
  {
    icon: History,
    title: 'Track and Pick Up',
    desc: 'Follow your queue status online and claim your order when it is ready.',
  },
];

const quickBenefits = [
  {
    icon: Upload,
    title: 'Remote uploads',
    desc: 'Send files ahead of time instead of waiting in line just to start your order.',
  },
  {
    icon: Shield,
    title: 'Safer file handling',
    desc: 'Move away from USB handoffs and into a cleaner cloud-based submission flow.',
  },
  {
    icon: Clock,
    title: 'Faster queue movement',
    desc: 'Automated checks help shops review requests more quickly and stay organized.',
  },
];

const homepageHighlights = [
  {
    icon: FileText,
    title: 'Smart file scanning',
    desc: 'SwiftPress checks page count and color details so pricing starts with stronger accuracy.',
  },
  {
    icon: QrCode,
    title: 'Walk-in friendly',
    desc: 'Guests can still join through a lightweight QR-based flow inside the shop.',
  },
  {
    icon: LayoutDashboard,
    title: 'Shop-ready workflow',
    desc: 'Staff get one place to review files, payments, queue progress, and release status.',
  },
];

const supportedInputs = [
  { icon: FileText, label: 'PDF / DOCX / PPTX' },
  { icon: ImageIcon, label: 'JPG / PNG' },
  { icon: LinkIcon, label: 'Cloud Links' },
];

export const Landing = () => {
  const { user } = useApp();
  const [activeStep, setActiveStep] = React.useState<number | null>(0);

  return (
    <div className="space-y-10 pb-10 sm:space-y-20 sm:pb-20">
      <section className="relative overflow-hidden rounded-[1.9rem] bg-gradient-to-br from-indigo-700 via-violet-600 to-fuchsia-500 px-4 py-12 text-white shadow-2xl shadow-indigo-200/60 sm:rounded-[2.6rem] sm:px-8 sm:py-20 lg:px-12 lg:py-24">
        <div className="absolute right-0 top-0 -mr-20 -mt-20 h-72 w-72 rounded-full bg-white/10 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute bottom-0 left-0 -mb-20 -ml-20 h-72 w-72 rounded-full bg-indigo-950/25 blur-3xl sm:h-96 sm:w-96" />

        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-black uppercase tracking-[0.22em] text-white/90">
              <Printer className="h-4 w-4" />
              {APP_NAME}
            </div>

            <div className="space-y-4">
              <h1 className="max-w-3xl text-3xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                Fast, Easy, and Organized <br />
                Print-to-Pickup
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-indigo-50/90 sm:text-lg">
                {APP_NAME} helps busy print shops handle uploads, automate page and color checks,
                reduce waiting, and move file transfers away from risky USB-based handoffs.
              </p>
            </div>

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
              <Link
                to="/create-order"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-base font-bold text-indigo-700 shadow-xl shadow-indigo-950/20 transition-all hover:bg-indigo-50 sm:w-auto sm:px-8 sm:py-4"
              >
                Start Order
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/about"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-base font-bold text-white transition-all hover:bg-white/15 sm:w-auto sm:px-8 sm:py-4"
              >
                Learn More
              </Link>
              {!user && (
                <Link
                  to="/guest"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-transparent px-5 py-3 text-base font-bold text-white/90 transition-all hover:bg-white/10 sm:w-auto sm:px-8 sm:py-4"
                >
                  <QrCode className="h-5 w-5" />
                  Guest Access
                </Link>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 min-[430px]:grid-cols-3 sm:max-w-xl sm:gap-3">
              {supportedInputs.map((type) => (
                <div
                  key={type.label}
                  className="rounded-2xl border border-white/15 bg-white/10 px-3 py-3 text-center backdrop-blur-sm"
                >
                  <type.icon className="mx-auto h-5 w-5 text-white/90" />
                  <p className="mt-2 text-[11px] font-bold leading-tight text-white/90 sm:text-xs">
                    {type.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/15 bg-slate-950/20 p-4 shadow-2xl shadow-indigo-950/20 backdrop-blur-sm sm:p-6">
            <div className="rounded-[1.6rem] border border-white/10 bg-white/10 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-100">
                    Why Teams Use It
                  </p>
                  <h2 className="mt-2 text-xl font-black text-white sm:text-2xl">
                    A cleaner print flow from upload to pickup
                  </h2>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-white">
                  <CheckCircle className="h-6 w-6" />
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {[
                  'Remote submission for online customers',
                  'QR-based entry flow for walk-in users',
                  'Automated page and color detection',
                  'Queue tracking, cloud storage, and staff review',
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/10 px-4 py-3"
                  >
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/15 text-xs font-black text-white">
                      +
                    </span>
                    <p className="text-sm leading-relaxed text-indigo-50/90">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-6">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-500">
            Why Choose {APP_NAME}
          </p>
          <h2 className="text-2xl font-black text-slate-900 sm:text-4xl">
            Built for people who want printing to feel easier
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            The homepage keeps the story simple: fewer manual steps, better file handling, and a
            more organized pickup experience for both customers and shop staff.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {quickBenefits.map((item) => (
            <div
              key={item.title}
              className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-black text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl">
        <div className="mb-8 text-center sm:mb-12">
          <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">How it Works</h2>
        </div>

        <div className="rounded-[2rem] border border-indigo-100/80 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-4 shadow-xl shadow-indigo-100/40 sm:rounded-[2.5rem] sm:p-6">
          <div className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2 lg:grid-cols-4 lg:gap-4">
            {steps.map((step, idx) => (
              <button
                key={step.title}
                type="button"
                aria-pressed={activeStep === idx}
                onClick={() => setActiveStep((current) => (current === idx ? null : idx))}
                onMouseEnter={() => setActiveStep(idx)}
                onMouseLeave={() =>
                  setActiveStep((current) => (current === idx ? null : current))
                }
                onFocus={() => setActiveStep(idx)}
                className={`group relative overflow-hidden rounded-[1.4rem] border px-4 py-4 text-left transition-all duration-300 sm:px-5 sm:py-5 ${
                  activeStep === idx
                    ? 'border-indigo-500 bg-indigo-600 text-white shadow-xl shadow-indigo-200/80'
                    : 'border-white/90 bg-white/90 text-slate-900 shadow-md shadow-indigo-100/70 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg'
                }`}
              >
                <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-sky-400 to-fuchsia-400 opacity-80" />
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-all duration-300 sm:h-14 sm:w-14 ${
                      activeStep === idx
                        ? 'bg-white/18 text-white'
                        : 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100'
                    }`}
                  >
                    <step.icon className="h-6 w-6 sm:h-7 sm:w-7" />
                  </div>
                  <span
                    className={`inline-flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-[11px] font-black uppercase tracking-[0.18em] ${
                      activeStep === idx ? 'bg-white/14 text-indigo-100' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    0{idx + 1}
                  </span>
                </div>
                <div className="mt-6">
                  <h3
                    className={`text-sm font-black sm:text-base ${
                      activeStep === idx ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {step.title}
                  </h3>
                </div>
              </button>
            ))}
          </div>

          <AnimatePresence initial={false}>
            {activeStep !== null && (
              <motion.div
                key={activeStep}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ duration: 0.2 }}
                className="mt-4 rounded-[1.5rem] border border-indigo-100 bg-white/90 p-4 shadow-lg shadow-indigo-100/60 sm:mt-5 sm:p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.24em] text-indigo-500">
                      Step 0{activeStep + 1}
                    </p>
                    <h3 className="mt-1 text-lg font-black text-slate-900">
                      {steps[activeStep].title}
                    </h3>
                  </div>
                  <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
                    {steps[activeStep].desc}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-10">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 sm:px-4 sm:py-2 sm:text-sm">
            <CheckCircle className="h-4 w-4" />
            Quick Look
          </div>
          <h2 className="text-2xl font-black leading-tight text-slate-900 sm:text-4xl">
            What you can do with {APP_NAME}
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-lg">
            Start an order, see how the flow works, and get the key details without digging through
            extra pages first.
          </p>

          <div className="space-y-3 rounded-[1.8rem] border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5">
            {[
              'Start an order in a few taps',
              'See the workflow right away',
              'Get the main benefits upfront',
              'Open About for the full overview',
            ].map((item) => (
              <div key={item} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-black text-white">
                  +
                </div>
                <p className="text-sm leading-relaxed text-slate-700">{item}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {homepageHighlights.map((item) => (
            <div
              key={item.title}
              className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-black text-slate-900 sm:text-lg">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
          <div className="rounded-[1.6rem] border border-indigo-100 bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-xl shadow-indigo-200/70 sm:col-span-2">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-indigo-100">
              Want to learn more?
            </p>
            <h3 className="mt-3 text-2xl font-black">Take a closer look at {APP_NAME}</h3>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-indigo-50/90">
              The About page covers the workflow, background, and the kind of print setup
              {` ${APP_NAME} `}is built for.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <Link
                to="/about"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 transition-colors hover:bg-indigo-50"
              >
                Open About
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/create-order"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/15"
              >
                Start an Order
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
