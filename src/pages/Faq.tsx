import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  CreditCard,
  Download,
  FileText,
  HelpCircle,
  History,
  Printer,
} from 'lucide-react';
import { APP_NAME } from '../constants';
import { useApp } from '../store';

type FaqItem = {
  answer: string[];
  id: string;
  question: string;
};

type FaqGroup = {
  description: string;
  icon: typeof FileText;
  id: string;
  items: FaqItem[];
  label: string;
  title: string;
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-PH', {
    currency: 'PHP',
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
    style: 'currency',
  }).format(value);
}

export const Faq = () => {
  const { catalog } = useApp();

  const bwRate =
    catalog.colorModes.find((option) => option.code === 'bw')?.pricing?.perPage ?? 4;
  const coloredRate =
    catalog.colorModes.find((option) => option.code === 'colored')?.pricing?.perPage ?? 10;
  const paymentMethodLabels = catalog.paymentMethods
    .filter((method) => method.isActive !== false)
    .map((method) => method.label);
  const finishingHighlights = catalog.finishingOptions
    .filter((option) => option.code !== 'none')
    .slice(0, 3)
    .map((option) => option.label);

  const faqGroups = React.useMemo<FaqGroup[]>(
    () => [
      {
        id: 'service',
        label: 'Service',
        title: `About ${APP_NAME}`,
        description: 'What the platform is for, who it helps, and how the flow works.',
        icon: Printer,
        items: [
          {
            id: 'service-what-is',
            question: `What is ${APP_NAME}?`,
            answer: [
              `${APP_NAME} is a print-to-pickup website that helps customers submit files ahead of time, review their print setup, and track orders more smoothly.`,
              'It is built to reduce waiting, organize file handling, and make the handoff between customer and print shop easier.',
            ],
          },
          {
            id: 'service-who-can-use',
            question: 'Who can use the website?',
            answer: [
              'Both registered users and guest or walk-in customers can use SwiftPress.',
              'Guests can still start an order without making a full account, while registered users get easier repeat access to the platform.',
            ],
          },
          {
            id: 'service-how-it-works',
            question: 'How does the order flow work?',
            answer: [
              'You upload your file first, review the scan result, then continue to print setup, billing, and final submission.',
            ],
          },
          {
            id: 'service-track',
            question: 'Can I track my order after submitting?',
            answer: [
              'Yes. SwiftPress includes order tracking so customers can follow queue progress and know when the print job is ready for pickup.',
              'This helps reduce the need to wait in the shop just to ask for updates.',
            ],
          },
        ],
      },
      {
        id: 'files',
        label: 'Files',
        title: 'Uploads and scanning',
        description: 'Common questions about supported files, scanning, and page review.',
        icon: FileText,
        items: [
          {
            id: 'files-supported',
            question: 'What files can I submit?',
            answer: [
              'SwiftPress accepts common document uploads like PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, and TXT.',
              'You can also submit images, links, or a note, depending on what you need to print.',
            ],
          },
          {
            id: 'files-scan',
            question: 'Does the website scan my file automatically?',
            answer: [
              'Yes. The system checks page count and color mode before you continue to the next stage.',
              'PDF files usually give the cleanest automatic scan result, while some Word files may still need manual review.',
            ],
          },
          {
            id: 'files-billing-stage',
            question: 'Why do I not see the billing summary right away?',
            answer: [
              'Billing appears after the scan and review step so the page count and color mode can be checked first.',
            ],
          },
          {
            id: 'files-wrong-pages',
            question: 'What if the page count is not correct?',
            answer: [
              'If a file needs review, SwiftPress lets you confirm or adjust the page count before moving on.',
              'That keeps the order flexible instead of forcing a wrong total into the final setup.',
            ],
          },
        ],
      },
      {
        id: 'install',
        label: 'Install',
        title: `Installing ${APP_NAME}`,
        description: 'How to add the app to Android phones, iPhones, iPads, and desktop browsers.',
        icon: Download,
        items: [
          {
            id: 'install-android',
            question: 'How do I install the app on Android?',
            answer: [
              `Open ${APP_NAME} in Chrome on your Android phone.`,
              'Tap the browser menu, then look for Install App or Add to Home screen.',
              'Once you confirm, the app should appear on your home screen like a regular app.',
            ],
          },
          {
            id: 'install-ios',
            question: 'How do I install the app on iPhone or iPad?',
            answer: [
              `Open ${APP_NAME} in Safari.`,
              'Tap the Share button, then choose Add to Home Screen.',
              'Confirm the name, then tap Add to place it on your home screen.',
            ],
          },
          {
            id: 'install-desktop',
            question: 'How do I install the app on a laptop or desktop?',
            answer: [
              `Open ${APP_NAME} in Chrome or Microsoft Edge.`,
              'Look for the install icon in the address bar, or open the browser menu and choose Install App.',
              'After installing, the app can open in its own window for quicker access.',
            ],
          },
          {
            id: 'install-missing',
            question: 'Why do I not see an install option?',
            answer: [
              'Some browsers do not show the install option right away.',
              'Try refreshing the page, giving the site a moment to fully load, or using Chrome, Edge, or Safari depending on your device.',
            ],
          },
        ],
      },
      {
        id: 'pricing',
        label: 'Pricing',
        title: 'Printing costs and billing',
        description: 'Current print rates, what affects the total, and where extra fees can appear.',
        icon: CreditCard,
        items: [
          {
            id: 'pricing-rates',
            question: 'How much does printing cost?',
            answer: [
              `Black and White printing is currently ${formatCurrency(bwRate)} per page.`,
              `Colored printing is currently ${formatCurrency(coloredRate)} per page.`,
              'The final total depends on the page count, selected color mode, number of copies, and any finishing option you add.',
            ],
          },
          {
            id: 'pricing-double-sided',
            question: 'Does double-sided printing cost more?',
            answer: [
              'Double-sided printing is billed by the sheet count instead of charging every page as a separate front page.',
              'For example, a 10-page file printed back-to-back uses 5 sheets per copy, so the base print cost is lower than single-sided output.',
            ],
          },
          {
            id: 'pricing-finishing',
            question: 'Are finishing options included in the base print rate?',
            answer: [
              'No. Finishing options are added separately from the base page rate.',
              finishingHighlights.length > 0
                ? `Options like ${finishingHighlights.join(', ')} can add extra charges depending on the selected service.`
                : 'Options like binding or lamination may add extra charges depending on the selected service.',
            ],
          },
          {
            id: 'pricing-review',
            question: 'What affects the total cost?',
            answer: [
              'The total depends on the confirmed page count, color mode, number of copies, and any finishing option you add.',
            ],
          },
        ],
      },
      {
        id: 'payment',
        label: 'Payment',
        title: 'Payment, pickup, and support',
        description: 'How payments are reviewed, how pickup works, and where to ask for help.',
        icon: History,
        items: [
          {
            id: 'payment-methods',
            question: 'What payment methods are available?',
            answer: [
              paymentMethodLabels.length > 0
                ? `Current payment options shown in the app include ${paymentMethodLabels.join(', ')}.`
                : 'Available payment methods depend on the print shop setup shown inside the app.',
              'Some methods may require proof of payment or a reference number before the job continues.',
            ],
          },
          {
            id: 'payment-proof',
            question: 'Do I need to upload proof of payment?',
            answer: [
              'If you choose an online payment method, you may be asked to upload proof of payment so the shop can review it.',
            ],
          },
          {
            id: 'payment-pickup',
            question: 'How do I know when my order is ready for pickup?',
            answer: [
              'Use the tracking page or your reference number to check the current order status.',
              'Once the job is marked ready for pickup, you can head to the shop and claim it.',
            ],
          },
          {
            id: 'payment-support',
            question: 'Where can I ask for help if something is unclear?',
            answer: [
              'You can contact the shop through the support details shown in the website footer.',
            ],
          },
        ],
      },
    ],
    [bwRate, coloredRate, finishingHighlights, paymentMethodLabels],
  );

  const [activeGroupId, setActiveGroupId] = React.useState(faqGroups[0]?.id ?? 'service');
  const [openItemId, setOpenItemId] = React.useState(faqGroups[0]?.items[0]?.id ?? '');

  React.useEffect(() => {
    if (!faqGroups.some((group) => group.id === activeGroupId)) {
      setActiveGroupId(faqGroups[0]?.id ?? 'service');
    }
  }, [activeGroupId, faqGroups]);

  React.useEffect(() => {
    const activeGroup = faqGroups.find((group) => group.id === activeGroupId);
    if (!activeGroup) {
      return;
    }

    if (!activeGroup.items.some((item) => item.id === openItemId)) {
      setOpenItemId(activeGroup.items[0]?.id ?? '');
    }
  }, [activeGroupId, faqGroups, openItemId]);

  const activeGroup = faqGroups.find((group) => group.id === activeGroupId) ?? faqGroups[0];

  return (
    <div className="space-y-8 pb-10 sm:space-y-12 sm:pb-20">
      <section className="overflow-hidden rounded-[2rem] border border-indigo-100 bg-gradient-to-br from-indigo-600 via-violet-600 to-sky-500 px-5 py-8 text-white shadow-2xl shadow-indigo-200/60 sm:px-8 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-black uppercase tracking-[0.24em] text-white/90">
              <HelpCircle className="h-4 w-4" />
              FAQs
            </div>
            <h1 className="text-3xl font-black leading-tight sm:text-5xl">
              Quick answers for printing, uploads, pricing, and pickup
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-indigo-50/90 sm:text-lg">
              Find the most common questions about {APP_NAME} in grouped sections that are easy to
              browse.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[1.5rem] border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-xs font-black uppercase tracking-[0.22em] text-indigo-100">
                Black and White
              </p>
              <p className="mt-3 text-3xl font-black">{formatCurrency(bwRate)}</p>
              <p className="mt-1 text-sm text-indigo-50/90">per page</p>
            </div>
            <div className="rounded-[1.5rem] border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-xs font-black uppercase tracking-[0.22em] text-indigo-100">
                Colored
              </p>
              <p className="mt-3 text-3xl font-black">{formatCurrency(coloredRate)}</p>
              <p className="mt-1 text-sm text-indigo-50/90">per page</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)] xl:gap-8">
        <div className="space-y-4">
          <div className="rounded-[1.8rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-500">
              Browse by group
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {faqGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => {
                    setActiveGroupId(group.id);
                    setOpenItemId(group.items[0]?.id ?? '');
                  }}
                  className={`rounded-[1.3rem] border px-4 py-4 text-left transition-all ${
                    activeGroupId === group.id
                      ? 'border-indigo-500 bg-indigo-600 text-white shadow-lg shadow-indigo-200/80'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                        activeGroupId === group.id
                          ? 'bg-white/15 text-white'
                          : 'bg-white text-indigo-600'
                      }`}
                    >
                      <group.icon className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-black">{group.label}</p>
                      <p
                        className={`mt-1 text-sm leading-relaxed ${
                          activeGroupId === group.id ? 'text-indigo-50/90' : 'text-slate-500'
                        }`}
                      >
                        {group.description}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-[1.8rem] border border-slate-200 bg-white p-5 shadow-lg shadow-slate-100 sm:p-6">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-indigo-500">
              {activeGroup.label}
            </p>
            <h2 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl">
              {activeGroup.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              {activeGroup.description}
            </p>
          </div>

          <div className="space-y-3">
            {activeGroup.items.map((item) => {
              const isOpen = openItemId === item.id;

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-lg shadow-slate-100"
                >
                  <button
                    type="button"
                    onClick={() => setOpenItemId((current) => (current === item.id ? '' : item.id))}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left sm:px-6 sm:py-5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                        <activeGroup.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-slate-900 sm:text-lg">
                          {item.question}
                        </h3>
                      </div>
                    </div>
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    >
                      <ChevronDown className="h-4 w-4" />
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <div className="border-t border-slate-100 px-5 pb-5 pt-1 sm:px-6 sm:pb-6">
                          <div className="space-y-3">
                            {item.answer.map((paragraph, index) => (
                              <p
                                key={`${item.id}-${index}`}
                                className="text-sm leading-relaxed text-slate-600 sm:text-base"
                              >
                                {paragraph}
                              </p>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
