import React from 'react';
import {
  CheckCircle,
  Clock,
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  QrCode,
  Shield,
} from 'lucide-react';
import { APP_NAME } from '../constants';

const challenges = [
  {
    icon: FileText,
    title: 'Manual pricing slows everything down',
    desc: 'Traditional shops still inspect page counts, color density, and print setup by hand, which leads to delays and inconsistent pricing.',
  },
  {
    icon: Clock,
    title: 'Queues waste time and crowd the shop',
    desc: 'Students and walk-in customers often stay on-site just to wait for updates, especially during midterms and finals.',
  },
  {
    icon: Shield,
    title: 'USB-based transfers create security risks',
    desc: 'Shortcut viruses, autorun malware, and corrupted files remain a real problem when removable drives are the main handoff method.',
  },
];

const systemModules = [
  {
    icon: FileText,
    title: 'Automated File Processing',
    desc: 'Parses uploaded documents to identify page count and color distribution for accurate cost computation.',
  },
  {
    icon: QrCode,
    title: 'Dual Customer Access',
    desc: 'Supports both remote online users and QR-enabled walk-in customers through the same queueing flow.',
  },
  {
    icon: Shield,
    title: 'Secure Cloud Document Handling',
    desc: 'Moves file transfer away from USB devices and into cloud-based storage that staff can review safely.',
  },
  {
    icon: LayoutDashboard,
    title: 'Admin Dashboard',
    desc: 'Gives staff one workspace for queue visibility, payment review, file preview, and order status updates.',
  },
  {
    icon: History,
    title: 'Queue Tracking and Release',
    desc: 'Lets customers monitor progress remotely while staff manage release and pickup in a more organized way.',
  },
  {
    icon: CreditCard,
    title: 'Payment Review Workflow',
    desc: 'Customers can submit payment references and receipts for staff verification before production continues.',
  },
];

const scopeHighlights = [
  {
    title: 'Built for university-area printing shops',
    desc: 'Designed for high-traffic shops in Sta. Mesa, Manila where academic demand spikes fast.',
  },
  {
    title: 'Designed for remote and walk-in customers',
    desc: 'Registered users can submit ahead of time, while walk-ins can join through a QR-based lightweight flow.',
  },
  {
    title: 'Current pilot boundaries are realistic',
    desc: 'Payment verification stays staff-reviewed, physical printing is still triggered manually, and stable internet is required.',
  },
];

export const About = () => {
  return (
    <div className="space-y-8 pb-10 sm:space-y-14 sm:pb-20">
      <section className="rounded-[2rem] border border-slate-200 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-5 py-8 text-white shadow-2xl shadow-indigo-950/10 sm:px-8 sm:py-10">
        <div className="max-w-4xl space-y-4">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-200">
            About {APP_NAME}
          </p>
          <h1 className="text-3xl font-black leading-tight sm:text-5xl">
            A cloud-based print workflow built for safer, smoother pickup
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-300 sm:text-lg">
            {APP_NAME} is designed for busy print environments that need a more organized way to
            accept files, review print requirements, manage queue flow, and reduce the friction that
            comes with manual, over-the-counter processes.
          </p>
        </div>
      </section>

      <section className="space-y-6">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-500">
            Why It Exists
          </p>
          <h2 className="text-2xl font-black text-slate-900 sm:text-4xl">
            Focused on the print-shop bottlenecks people actually feel
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            {APP_NAME} addresses the issues that slow shops and frustrate customers most: manual
            cost checking, crowded waiting areas, and unsafe file transfers in busy university zones.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {challenges.map((item) => (
            <div
              key={item.title}
              className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-indigo-600">
                <item.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-black text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 sm:px-4 sm:py-2 sm:text-sm">
            <CheckCircle className="h-4 w-4" />
            What {APP_NAME} Handles
          </div>
          <h2 className="text-2xl font-black leading-tight text-slate-900 sm:text-4xl">
            Submission, automation, queueing, and secure file access in one flow
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-lg">
            {APP_NAME} brings together remote uploads, automated file processing, digital queue
            management, payment review, and secure document access for staff in one workflow.
          </p>

          <div className="space-y-3 rounded-[1.8rem] border border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-sky-50 p-5">
            {[
              'Supports registered online users and QR-based walk-in submissions.',
              'Automatically detects page count and color distribution to reduce pricing errors.',
              'Organizes work through admin controls, queue visibility, and job batching support.',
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
          {systemModules.map((module) => (
            <div
              key={module.title}
              className="rounded-[1.6rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <module.icon className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-black text-slate-900 sm:text-lg">
                {module.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{module.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-xl shadow-slate-100 sm:p-7">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-500">
            Best Fit
          </p>
          <h2 className="text-2xl font-black text-slate-900 sm:text-3xl">
            Built for focused, practical print operations
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            {APP_NAME} is designed for document submission, automated file analysis, order
            management, and a safer cloud-first workflow for localized print operations.
          </p>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {scopeHighlights.map((item, index) => (
            <div
              key={item.title}
              className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5"
            >
              <p className="text-xs font-black uppercase tracking-[0.22em] text-indigo-500">
                0{index + 1}
              </p>
              <h3 className="mt-3 text-lg font-black text-slate-900">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
