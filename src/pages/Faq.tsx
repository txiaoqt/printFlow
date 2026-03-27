import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  CreditCard,
  Download,
  FileText,
  HelpCircle,
  History,
  LayoutDashboard,
  Printer,
  QrCode,
  Upload,
} from 'lucide-react';
import { APP_NAME } from '../constants';
import { useApp } from '../store';
import type { CatalogOption } from '../types';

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

function readNumericMetadata(metadata: Record<string, unknown> | undefined, key: string) {
  const value = metadata?.[key];
  return typeof value === 'number' ? value : undefined;
}

function readPriceRange(metadata: Record<string, unknown> | undefined) {
  const value = metadata?.priceRange;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }

  const min = readNumericMetadata(value as Record<string, unknown>, 'min');
  const max = readNumericMetadata(value as Record<string, unknown>, 'max');
  if (typeof min === 'number' && typeof max === 'number') {
    return { max, min };
  }

  return null;
}

function describeFinishingPrice(option: CatalogOption) {
  const paperSizePricing = option.metadata?.paperSizePricing;
  if (paperSizePricing && typeof paperSizePricing === 'object' && !Array.isArray(paperSizePricing)) {
    const entries = Object.entries(paperSizePricing)
      .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
      .slice(0, 3);

    if (entries.length > 0) {
      const formatted = entries
        .map(([paperSizeCode, price]) => `${paperSizeCode.toUpperCase()} ${formatCurrency(price)}`)
        .join(', ');
      return `${option.label}: ${formatted} per sheet${entries.length >= 3 ? ' depending on paper size' : ''}.`;
    }
  }

  const parts: string[] = [];
  if (typeof option.pricing?.flat === 'number' && option.pricing.flat > 0) {
    parts.push(`${formatCurrency(option.pricing.flat)} flat`);
  }
  if (typeof option.pricing?.perCopy === 'number' && option.pricing.perCopy > 0) {
    parts.push(`${formatCurrency(option.pricing.perCopy)} per copy`);
  }
  if (typeof option.pricing?.perPage === 'number' && option.pricing.perPage > 0) {
    parts.push(`${formatCurrency(option.pricing.perPage)} per sheet`);
  }

  if (parts.length > 0) {
    return `${option.label}: ${parts.join(' + ')}.`;
  }

  const priceRange = readPriceRange(option.metadata);
  if (priceRange) {
    return `${option.label}: usually ${formatCurrency(priceRange.min)} to ${formatCurrency(priceRange.max)}.`;
  }

  return `${option.label}: pricing depends on the selected setup.`;
}

const workflowGuide = [
  {
    icon: Upload,
    id: 'submit',
    title: 'Submit File',
    summary: 'Upload your file, image, link, or note so the shop can start reviewing your request.',
    details: [
      'Start your order by uploading the document or print source you want to submit.',
      'SwiftPress keeps the file in the queue first, so staff can already see that a request is coming in.',
    ],
  },
  {
    icon: FileText,
    id: 'scan',
    title: 'Auto Scan',
    summary: 'The system checks page count and color details before the print setup continues.',
    details: [
      'Supported files go through a scan step to estimate or detect the page count and color mode.',
      'If something needs review, you can still correct it before moving forward.',
    ],
  },
  {
    icon: LayoutDashboard,
    id: 'review',
    title: 'Review Setup',
    summary: 'Choose the print settings, confirm the billing summary, and review the order details.',
    details: [
      'After scanning, you continue to print setup where you select paper size, color mode, print side, orientation, and finishing.',
      'You can review the billing summary before final submission so the order is clear before it reaches production.',
    ],
  },
  {
    icon: QrCode,
    id: 'track',
    title: 'Track and Pick Up',
    summary: 'Submit the order, monitor its status, and claim it once the shop marks it ready.',
    details: [
      'After submission, use the tracking page or reference number to check the order progress.',
      'Once the shop updates the order to ready for pickup, you can head over and claim it.',
    ],
  },
] as const;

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
  const finishingServiceAnswers = React.useMemo(
    () => {
      const enabledOptions = catalog.finishingOptions.filter(
        (option) => option.code !== 'none' && option.isActive !== false,
      );

      if (enabledOptions.length === 0) {
        return ['Extra services like binding and lamination depend on the print shop setup shown in the app.'];
      }

      return [
        'Extra service prices follow the current shop catalog in SwiftPress.',
        ...enabledOptions.map((option) => describeFinishingPrice(option)),
      ];
    },
    [catalog.finishingOptions],
  );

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
            id: 'pricing-services',
            question: 'How much are extra services like binding or lamination?',
            answer: finishingServiceAnswers,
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
    [bwRate, coloredRate, finishingHighlights, finishingServiceAnswers, paymentMethodLabels],
  );

  const [openItemId, setOpenItemId] = React.useState(faqGroups[0]?.items[0]?.id ?? '');

  return (
    <div className="space-y-6 overflow-x-hidden px-1 pb-8 sm:px-0 sm:space-y-12 sm:pb-20">
      <section className="relative overflow-hidden rounded-[1.85rem] border border-[var(--site-border)] bg-white px-4 py-6 shadow-[0_24px_70px_-40px_rgba(53,106,246,0.35)] sm:rounded-[2rem] sm:px-8 sm:py-10">
        <div className="absolute right-0 top-0 h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(53,106,246,0.14),transparent_68%)] blur-2xl" />
        <div className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,#356AF6_0%,#6EA8FF_100%)]" />
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-end">
          <div className="space-y-3 sm:space-y-4">
            <div className="ui-accent-kicker inline-flex items-center gap-2 rounded-full border border-[var(--site-border)] bg-[var(--site-primary-soft)] px-3 py-1.5 text-xs uppercase text-[var(--site-primary)]">
              <HelpCircle className="h-4 w-4" />
              FAQs
            </div>
            <h1 className="text-[1.95rem] font-black leading-[1.06] text-slate-950 sm:text-5xl sm:leading-tight">
              Quick answers for printing, uploads, pricing, and pickup
            </h1>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-lg">
              Find the most common questions about {APP_NAME} in grouped sections that are easy to
              browse.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="rounded-[1.25rem] border border-[var(--site-border)] bg-white p-3 shadow-sm shadow-blue-50 sm:rounded-[1.5rem] sm:p-4">
              <p className="ui-accent-kicker text-[11px] uppercase text-[var(--site-primary)] sm:text-xs">
                Black and White
              </p>
              <p className="ui-accent-copy mt-2 text-[2rem] leading-none text-slate-950 sm:mt-3 sm:text-3xl">
                {formatCurrency(bwRate)}
              </p>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">per page</p>
            </div>
            <div className="rounded-[1.25rem] border border-[var(--site-border)] bg-white p-3 shadow-sm shadow-blue-50 sm:rounded-[1.5rem] sm:p-4">
              <p className="ui-accent-kicker text-[11px] uppercase text-[var(--site-primary)] sm:text-xs">
                Colored
              </p>
              <p className="ui-accent-copy mt-2 text-[2rem] leading-none text-slate-950 sm:mt-3 sm:text-3xl">
                {formatCurrency(coloredRate)}
              </p>
              <p className="mt-1 text-xs text-slate-500 sm:text-sm">per page</p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-6 sm:space-y-8">
        {faqGroups.map((group) => (
          <div key={group.id} className="space-y-3 sm:space-y-5">
            {group.id === 'service' && (
              <div className="overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white shadow-lg shadow-slate-100 sm:rounded-[1.6rem]">
                <button
                  type="button"
                  onClick={() =>
                    setOpenItemId((current) =>
                      current === 'service-guide-panel' ? '' : 'service-guide-panel',
                    )
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:gap-4 sm:px-6 sm:py-5"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 sm:h-10 sm:w-10 sm:rounded-2xl">
                      <LayoutDashboard className="h-4 w-4 sm:h-5 sm:w-5" />
                    </div>
                    <div>
                      <h3 className="ui-accent-copy text-[15px] leading-snug text-slate-900 sm:text-lg">
                        How do I use {APP_NAME} from upload to pickup?
                      </h3>
                    </div>
                  </div>
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-transform sm:h-9 sm:w-9 ${
                      openItemId === 'service-guide-panel' ? 'rotate-180' : ''
                    }`}
                  >
                    <ChevronDown className="h-4 w-4" />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {openItemId === 'service-guide-panel' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-slate-100 px-4 pb-4 pt-4 sm:px-6 sm:pb-6">
                        <div className="space-y-3 sm:space-y-4">
                          {workflowGuide.map((step, index) => (
                            <div
                              key={step.id}
                              className="rounded-[1.25rem] border border-[var(--site-border)] bg-[var(--site-surface)] p-4 shadow-sm shadow-slate-100 sm:rounded-[1.45rem] sm:p-5"
                            >
                              <div className="flex items-start gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--site-primary)] text-white shadow-md shadow-blue-100">
                                  <step.icon className="h-5 w-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="ui-accent-kicker inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[var(--site-primary-soft)] px-2 text-[11px] uppercase text-[var(--site-primary)]">
                                      0{index + 1}
                                    </span>
                                    <h4 className="ui-accent-copy text-base text-slate-900 sm:text-lg">
                                      {step.title}
                                    </h4>
                                  </div>
                                  <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
                                    {step.summary}
                                  </p>
                                  <div className="mt-3 space-y-2">
                                    {step.details.map((detail) => (
                                      <div key={detail} className="flex items-start gap-2.5">
                                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--site-primary)]" />
                                        <p className="text-sm leading-relaxed text-slate-600">
                                          {detail}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            <div className="rounded-[1.45rem] border border-slate-200 bg-white p-4 shadow-lg shadow-slate-100 sm:rounded-[1.8rem] sm:p-6">
              <p className="ui-accent-kicker text-xs uppercase text-[var(--site-primary)]">
                {group.label}
              </p>
              <h2 className="mt-2 text-[1.6rem] font-black leading-[1.1] text-slate-900 sm:text-3xl">
                {group.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                {group.description}
              </p>
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              {group.items.map((item) => {
                const isOpen = openItemId === item.id;

                return (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-[1.35rem] border border-slate-200 bg-white shadow-lg shadow-slate-100 sm:rounded-[1.6rem]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenItemId((current) => (current === item.id ? '' : item.id))}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:gap-4 sm:px-6 sm:py-5"
                    >
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 sm:h-10 sm:w-10 sm:rounded-2xl">
                          <group.icon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </div>
                        <div>
                          <h3 className="ui-accent-copy text-[15px] leading-snug text-slate-900 sm:text-lg">
                            {item.question}
                          </h3>
                        </div>
                      </div>
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-transform sm:h-9 sm:w-9 ${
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
                          <div className="border-t border-slate-100 px-4 pb-4 pt-1 sm:px-6 sm:pb-6">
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
        ))}
      </section>
    </div>
  );
};
