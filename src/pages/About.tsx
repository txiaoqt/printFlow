import React from 'react';
import {
  CheckCircle,
  Clock,
  FileText,
  LayoutDashboard,
  QrCode,
  Shield,
} from 'lucide-react';
import { APP_NAME } from '../constants';

const challenges = [
  {
    icon: FileText,
    title: 'Manual pricing slows everything down',
    desc: 'Many shops still check page counts, color use, and print setup by hand, which can slow service and create uneven pricing.',
  },
  {
    icon: Clock,
    title: 'Queues waste time and crowd the shop',
    desc: 'Customers often stay on-site just to wait for updates, especially during busy school periods.',
  },
  {
    icon: Shield,
    title: 'USB-based transfers create security risks',
    desc: 'Shortcut viruses, autorun malware, and corrupted files are still a risk when removable drives are the main handoff method.',
  },
];

const systemModules = [
  {
    icon: FileText,
    title: 'Smart file scanning',
    desc: 'Checks uploaded documents for page count and color details before the order moves to full print setup.',
  },
  {
    icon: QrCode,
    title: 'Flexible customer access',
    desc: 'Supports both registered users and a lighter guest or walk-in flow without forcing everyone into the same path.',
  },
  {
    icon: Shield,
    title: 'Safer file handoff',
    desc: 'Moves file transfer away from USB devices and into cloud-based storage that staff can review more safely.',
  },
  {
    icon: LayoutDashboard,
    title: 'Queue and order management',
    desc: 'Gives staff one place to review files, verify payments, monitor progress, and update release status.',
  },
];

const scopeHighlights = [
  {
    title: 'Best for busy local print shops',
    desc: 'Works well for shops handling frequent document jobs and repeated customer traffic, especially near schools and campuses.',
  },
  {
    title: 'Still practical, not overly automated',
    desc: 'Payment review and final production checks can stay with staff, while SwiftPress handles the digital side of the workflow.',
  },
];

export const About = () => {
  return (
    <div className="space-y-8 px-1 pb-10 sm:px-0 sm:space-y-14 sm:pb-20">
      <section className="relative overflow-hidden rounded-[2rem] border border-[var(--site-border)] bg-white px-5 py-8 shadow-[0_24px_70px_-40px_rgba(53,106,246,0.35)] sm:px-8 sm:py-10">
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(53,106,246,0.14),transparent_68%)] blur-2xl" />
        <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#356AF6_0%,#6EA8FF_100%)]" />
        <div className="max-w-4xl space-y-4">
          <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
            About {APP_NAME}
          </p>
          <h1 className="text-[1.95rem] font-black leading-[1.06] text-slate-950 sm:text-5xl sm:leading-tight">
            A clean digital print flow for safer, smoother pickup
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-lg">
            {APP_NAME} gives print shops a cleaner way to receive files, review print details,
            manage queue flow, and prepare orders before pickup.
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <div className="max-w-3xl space-y-3">
          <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
            Why It Exists
          </p>
          <h2 className="text-[1.6rem] font-black leading-[1.1] text-slate-900 sm:text-4xl">
            Focused on the print-shop bottlenecks people actually feel
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            {APP_NAME} is meant to ease the friction that shows up most often in everyday print
            service: manual checking, crowded waiting, and risky file handoffs.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {challenges.map((item) => (
            <div
              key={item.title}
              className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--site-primary-soft)] text-[var(--site-primary)]">
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="ui-accent-copy mt-4 text-base text-slate-900 sm:text-lg">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-[var(--site-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--site-primary)] sm:px-4 sm:py-2 sm:text-sm">
            <CheckCircle className="h-4 w-4" />
            What {APP_NAME} Handles
          </div>
          <h2 className="text-[1.6rem] font-black leading-[1.1] text-slate-900 sm:text-4xl">
            The main parts of the workflow in one place
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-lg">
            Instead of splitting uploads, checking, and order monitoring across separate steps,
            {` ${APP_NAME} `}keeps the core workflow together in one system.
          </p>

          <div className="space-y-3 rounded-[1.8rem] border border-[var(--site-border)] bg-[linear-gradient(135deg,#f9fbff_0%,#eef5ff_100%)] p-5">
            {[
              'Customers can submit files before arriving at the shop.',
              'Page and color checks help reduce manual back-and-forth.',
              'Staff get a clearer view of file review, queue progress, and release status.',
            ].map((item) => (
              <div key={item} className="flex items-start gap-3">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--site-primary)] text-xs font-black text-white">
                  +
                </div>
                <p className="text-sm leading-relaxed text-slate-700">{item}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {systemModules.map((module) => (
            <div
              key={module.title}
              className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--site-primary-soft)] text-[var(--site-primary)]">
                <module.icon className="h-6 w-6" />
              </div>
              <h3 className="ui-accent-copy mt-4 text-[0.98rem] text-slate-900 sm:text-lg">
                {module.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{module.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-xl shadow-slate-100 sm:p-7">
        <div className="max-w-3xl space-y-3">
          <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
            Best Fit
          </p>
          <h2 className="text-[1.5rem] font-black leading-[1.12] text-slate-900 sm:text-3xl">
            Built for focused, practical print operations
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            {APP_NAME} is a good fit for shops that want a cleaner digital front for submission,
            review, and queue handling without removing staff oversight from the process.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {scopeHighlights.map((item, index) => (
            <div
              key={item.title}
            className="rounded-[1.5rem] border border-[var(--site-border)] bg-[var(--site-primary-soft)]/35 p-5"
            >
              <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                0{index + 1}
              </p>
              <h3 className="ui-accent-copy mt-3 text-base text-slate-900 sm:text-lg">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
