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
    desc: 'Send files ahead of time instead of lining up just to begin your order.',
  },
  {
    icon: Shield,
    title: 'Safer file handling',
    desc: 'Move away from USB handoffs and into a cleaner cloud-based submission flow.',
  },
  {
    icon: Clock,
    title: 'Faster queue movement',
    desc: 'Automatic checks help shops review requests more quickly and stay organized.',
  },
];

const supportedInputs = [
  { icon: FileText, label: 'PDF / DOCX / PPTX' },
  { icon: ImageIcon, label: 'JPG / PNG' },
  { icon: LinkIcon, label: 'Cloud Links' },
];

const heroHighlights = [
  'Upload files before arriving',
  'Review page and color scan results',
  'Track progress before pickup',
];

export const Landing = () => {
  const { user } = useApp();
  const [activeStep, setActiveStep] = React.useState<number | null>(0);
  const selectedStepIndex = activeStep ?? 0;
  const currentStep = steps[selectedStepIndex];
  const nextStep = steps[selectedStepIndex + 1] ?? null;

  return (
    <div className="space-y-10 px-1 pb-10 sm:px-0 sm:space-y-20 sm:pb-20">
      <section className="relative overflow-hidden rounded-[2rem] border border-[var(--site-border)] bg-white px-4 py-6 text-slate-900 shadow-[0_24px_70px_-40px_rgba(53,106,246,0.35)] sm:rounded-[2.6rem] sm:px-8 sm:py-16 lg:px-12 lg:py-20">
        <div className="absolute right-0 top-0 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(53,106,246,0.18),transparent_68%)] blur-2xl sm:h-72 sm:w-72" />
        <div className="absolute bottom-0 left-0 h-40 w-40 rounded-full bg-[radial-gradient(circle,rgba(96,165,250,0.14),transparent_68%)] blur-2xl sm:h-64 sm:w-64" />
        <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#356AF6_0%,#6EA8FF_100%)]" />

        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-center lg:gap-8">
          <div className="space-y-6 sm:space-y-6">
            <div className="space-y-5 sm:space-y-6">
              <div className="ui-accent-kicker inline-flex items-center gap-2 rounded-full border border-[var(--site-border)] bg-[var(--site-primary-soft)] px-3 py-1.5 text-xs uppercase text-[var(--site-primary)]">
                <Printer className="h-4 w-4" />
                {APP_NAME}
              </div>

              <div className="space-y-4">
                <h1 className="max-w-3xl text-[2rem] font-black leading-[1.04] tracking-[-0.04em] text-slate-950 sm:text-5xl sm:leading-tight sm:tracking-tight lg:text-6xl">
                  Fast, Easy, and Organized{' '}
                  <span className="text-[var(--site-primary)]">
                  <span className="hidden sm:inline">
                    <br />
                  </span>{' '}
                  Print-to-Pickup
                  </span>
                </h1>
                <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-lg">
                  {APP_NAME} helps print shops receive files earlier, check page and color details,
                  and keep pickup more organized.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
                <Link
                  to="/create-order"
                  className="ui-accent-copy col-span-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] px-5 py-3 text-base text-white shadow-lg shadow-blue-100 transition-all hover:bg-[var(--site-primary-strong)] sm:w-auto sm:px-8 sm:py-4"
                >
                  Start Order
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <Link
                  to="/about"
                  className={`ui-accent-copy flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--site-border)] bg-white px-5 py-3 text-base text-slate-900 transition-all hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)] sm:w-auto sm:px-8 sm:py-4 ${
                    user ? 'col-span-2' : ''
                  }`}
                >
                  Learn More
                </Link>
                {!user && (
                  <Link
                    to="/guest"
                    className="ui-accent-copy flex w-full items-center justify-center gap-2 rounded-2xl border border-[var(--site-border)] bg-white px-5 py-3 text-base text-slate-900 transition-all hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)] sm:w-auto sm:px-8 sm:py-4"
                  >
                    <QrCode className="h-5 w-5 text-[var(--site-primary)]" />
                    Guest Access
                  </Link>
                )}
              </div>
            </div>

            <div className="space-y-3 lg:pt-2">
              <p className="ui-accent-kicker text-[11px] uppercase text-slate-400">
                Supported Formats
              </p>
              <div className="grid grid-cols-3 gap-2.5 sm:max-w-xl sm:gap-3">
                {supportedInputs.map((type) => (
                  <div
                    key={type.label}
                    className="rounded-2xl border border-[var(--site-border)] bg-[var(--site-surface)] px-2.5 py-3 text-center shadow-sm shadow-blue-50 sm:px-3"
                  >
                    <type.icon className="mx-auto h-5 w-5 text-[var(--site-primary)]" />
                    <p className="ui-accent-copy mt-2 text-[10px] leading-tight text-slate-600 sm:text-xs">
                      {type.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="hidden rounded-[2rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f8fbff_0%,#edf4ff_100%)] p-4 shadow-xl shadow-blue-50 lg:block sm:p-6">
            <div className="rounded-[1.6rem] border border-[var(--site-border)] bg-white p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                    Why Teams Use It
                  </p>
                  <h2 className="ui-accent-copy mt-2 max-w-[14rem] text-xl leading-tight text-slate-950 sm:max-w-none sm:text-2xl">
                    A smoother path from upload to pickup
                  </h2>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--site-primary)] text-white shadow-md shadow-blue-100 sm:h-12 sm:w-12">
                  <CheckCircle className="h-6 w-6" />
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {heroHighlights.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-2xl border border-[var(--site-border)] bg-[var(--site-primary-soft)]/40 px-4 py-3"
                  >
                    <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black text-[var(--site-primary)] ring-1 ring-[var(--site-border)]">
                      +
                    </span>
                    <p className="text-sm leading-relaxed text-slate-600">{item}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[1.8rem] border border-[var(--site-border)] bg-white px-4 py-5 shadow-lg shadow-blue-50 lg:hidden">
        <div className="max-w-3xl space-y-2 px-1">
          <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
            Why Teams Use It
          </p>
          <h2 className="ui-accent-copy max-w-[16rem] text-[1.6rem] leading-[1.1] text-slate-950">
            A smoother path from upload to pickup
          </h2>
        </div>
        <div className="mt-4 rounded-[1.55rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f8fbff_0%,#eef5ff_100%)] p-3.5">
          <div className="space-y-3">
            {heroHighlights.map((item) => (
              <div
                key={item}
                className="flex items-start gap-3 rounded-[1.2rem] border border-[var(--site-border)] bg-white px-4 py-3.5 shadow-sm shadow-blue-50"
              >
                <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-black text-[var(--site-primary)] ring-1 ring-[var(--site-border)]">
                  +
                </span>
                <p className="text-[13px] leading-relaxed text-slate-600">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-6">
        <div className="max-w-3xl space-y-3">
          <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
            Why Choose {APP_NAME}
          </p>
          <h2 className="text-[1.6rem] font-black leading-[1.1] text-slate-900 sm:text-4xl">
            Built for people who want printing to feel easier
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            Fewer manual steps, cleaner file handling, and a more organized pickup experience.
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
              <h3 className="ui-accent-copy mt-4 text-lg text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-6">
          <div className="rounded-[2rem] border border-[var(--site-border)] bg-white p-5 shadow-xl shadow-blue-50 sm:p-6">
            <div className="space-y-3">
              <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                How it Works
              </p>
              <h2 className="text-[1.6rem] font-black leading-[1.1] text-slate-900 sm:text-3xl">
                Four clear steps from upload to pickup
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
                SwiftPress keeps the process easy to follow, with each stage showing what happens now
                and what comes next.
              </p>
            </div>

            <div className="mt-5 space-y-3">
              {steps.map((step, idx) => {
                const isActive = selectedStepIndex === idx;

                return (
                  <button
                    key={step.title}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActiveStep(idx)}
                    onMouseEnter={() => setActiveStep(idx)}
                    onFocus={() => setActiveStep(idx)}
                    className={`flex w-full items-start gap-3 rounded-[1.35rem] border px-4 py-4 text-left transition-all duration-300 ${
                      isActive
                        ? 'border-[var(--site-primary)] bg-[var(--site-primary-soft)] shadow-md shadow-blue-100'
                        : 'border-[var(--site-border)] bg-white hover:border-[var(--site-border-strong)] hover:bg-[var(--site-surface)]'
                    }`}
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                        isActive
                          ? 'bg-[var(--site-primary)] text-white shadow-md shadow-blue-100'
                          : 'bg-[var(--site-primary-soft)] text-[var(--site-primary)]'
                      }`}
                    >
                      <step.icon className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="ui-accent-kicker text-[11px] uppercase text-[var(--site-primary)]">
                        Step 0{idx + 1}
                      </p>
                      <h3 className="ui-accent-copy mt-1 text-base text-slate-900">{step.title}</h3>
                      <p className="mt-1 text-sm leading-relaxed text-slate-500">{step.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentStep.title}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="relative overflow-hidden rounded-[2rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f8fbff_0%,#eef5ff_100%)] p-5 shadow-xl shadow-blue-50 sm:p-7"
            >
              <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(53,106,246,0.14),transparent_68%)] blur-2xl" />
              <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#356AF6_0%,#6EA8FF_100%)]" />

              <div className="relative space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-2">
                    <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                      Step 0{selectedStepIndex + 1}
                    </p>
                    <h3 className="text-[1.75rem] font-black leading-[1.08] text-slate-950 sm:text-[2.2rem]">
                      {currentStep.title}
                    </h3>
                  </div>
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[1.35rem] bg-[var(--site-primary)] text-white shadow-lg shadow-blue-100 sm:h-16 sm:w-16">
                    <currentStep.icon className="h-7 w-7 sm:h-8 sm:w-8" />
                  </div>
                </div>

                <div className="rounded-[1.45rem] border border-white/70 bg-white/90 p-4 shadow-sm shadow-blue-50 sm:p-5">
                  <p className="ui-accent-kicker text-[11px] uppercase text-[var(--site-primary)]">
                    What happens here
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                    {currentStep.desc}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[1.35rem] border border-[var(--site-border)] bg-white/85 p-4 shadow-sm shadow-blue-50">
                    <p className="ui-accent-kicker text-[11px] uppercase text-slate-500">
                      Current focus
                    </p>
                    <p className="ui-accent-copy mt-2 text-base text-slate-900">
                      {currentStep.title}
                    </p>
                  </div>
                  <div className="rounded-[1.35rem] border border-[var(--site-border)] bg-white/85 p-4 shadow-sm shadow-blue-50">
                    <p className="ui-accent-kicker text-[11px] uppercase text-slate-500">
                      {nextStep ? 'Up next' : 'End of flow'}
                    </p>
                    <p className="ui-accent-copy mt-2 text-base text-slate-900">
                      {nextStep ? nextStep.title : 'Ready for pickup'}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      <section className="rounded-[2rem] border border-[var(--site-border)] bg-white p-6 shadow-xl shadow-blue-50 sm:p-8">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="space-y-3">
            <div className="ui-accent-kicker inline-flex items-center gap-2 rounded-full border border-[var(--site-border)] bg-[var(--site-primary-soft)] px-3 py-1.5 text-xs uppercase text-[var(--site-primary)]">
              <CheckCircle className="h-4 w-4" />
              Learn More
            </div>
            <h2 className="text-[1.6rem] font-black leading-[1.1] text-slate-950 sm:text-4xl">
              Need the full details?
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Visit the About page for the full overview, or check the FAQs for quick answers about
              uploads, pricing, and pickup.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              to="/about"
              className="ui-accent-copy inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--site-primary)] px-5 py-3 text-sm text-white transition-colors hover:bg-[var(--site-primary-strong)]"
            >
              Open About
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/faq"
              className="ui-accent-copy inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--site-border)] bg-white px-5 py-3 text-sm text-slate-900 transition-colors hover:border-[var(--site-border-strong)] hover:bg-[var(--site-primary-soft)]"
            >
              Browse FAQs
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
