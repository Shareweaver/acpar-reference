import React, { useState } from 'react';
import { ChevronDown, HelpCircle, ArrowRight, BookOpen } from 'lucide-react';
import { RoutePath } from '../config';

interface FaqPageProps {
  navigate: (to: RoutePath) => void;
}

interface FaqItem {
  q: string;
  a: string;
  link?: { label: string; to: RoutePath };
}

const BEGINNER_FAQS: FaqItem[] = [
  {
    q: 'Do you sell or lease AI equipment?',
    a: 'Yes—we support all three paths depending on your budget. Path A is a free DIY guide if you want to use your own gear. Path B is custom component brokering where we source, assemble, and tune a private AI machine that you own outright. Path C connects you with vetted commercial leasing partners if you prefer a predictable monthly payment instead of paying upfront.',
    link: { label: 'Take the 2-Minute Hardware Finder →', to: '/diagnostic' },
  },
  {
    q: 'How much does a private AI setup cost?',
    a: 'If you already have a capable desktop or workstation, you can start for $0 using our DIY Guide (Path A). A dedicated starter business AI machine typically runs around $2,000–$3,500 one-time (Path B), while larger multi-user or heavy-workload servers range from $4,500–$10,000+. Monthly hardware leasing (Path C) spreads the cost into a predictable operating expense. Exact quotes are tailored to your Hardware Finder results.',
    link: { label: 'Try the Rent vs. Own Cost Calculator →', to: '/beginner' },
  },
  {
    q: 'Do you have a free book or PDF I can download and share?',
    a: 'Yes! We offer a completely free, plain-English mini e-book ("Own Your Own AI: A Plain-English Guide for Business Owners") with zero email sign-up required. You can read it online, print a clean black-and-white copy, or save it as a PDF to share with your business partner, spouse, or colleagues.',
    link: { label: 'Open & Print the Free E-Book (PDF) →', to: '/guide' },
  },
  {
    q: 'Do you sell the actual open-weight AI models?',
    a: 'No! Open-weight AI models (like Llama, Qwen, Mistral, DeepSeek, Faster-Whisper, and Fish Speech) are free to download and run on your own machine—you never pay us or Big Tech per-word or per-seat licensing fees. We help you choose, source, or lease the right hardware and software stack so everything runs smoothly.',
    link: { label: 'Read our short guide to Open-Weight Models & Software →', to: '/models' },
  },
  {
    q: 'Do I need to be a computer expert to get started?',
    a: 'Not at all. Everything on our Beginner Path is written in plain English without tech jargon. You can start with our free E-Book or take the 2-Minute Hardware Finder to see which option fits your comfort level.',
  },
  {
    q: 'Does private AI still work if my internet is slow or goes out?',
    a: 'Yes. Because the AI lives on your own local machine inside your building, farms, rural offices, shops, and studios can keep searching files, drafting letters, and running workflows even when broadband is intermittent or unplugged.',
  },
  {
    q: 'Do you sell or share my contact information?',
    a: 'Never. ShareWeaver LLC maintains a strict zero-sale, zero-rental, and zero-brokerage data policy. Our Hardware Finder runs locally in your browser, and your brief is only sent to us if you choose to submit it.',
    link: { label: 'Read our Privacy Policy →', to: '/privacy' },
  },
];

const TECHNICAL_FAQS: FaqItem[] = [
  {
    q: 'If I run an air-gapped or local-only model, do I have to register with ACPAR?',
    a: 'No. Private, isolated local servers require zero registration under ACPAR. Even public agents can create a did:acpar identity without us. Registering is optional and only matters to servers that choose to check our registry.',
    link: { label: 'Inspect the ACPAR Protocol →', to: '/protocol' },
  },
  {
    q: 'Can I move my hardware, data, or models later without vendor lock-in?',
    a: 'Yes. Open-weight models and standard Linux/Docker runtimes are 100% portable. You own your hardware, your data, and your weights—nothing locks you to a single cloud vendor.',
  },
];

export const FaqPage: React.FC<FaqPageProps> = ({ navigate }) => {
  const [openKey, setOpenKey] = useState<string | null>('b-0');

  const toggle = (key: string) => setOpenKey((prev) => (prev === key ? null : key));

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
      <div className="border-b border-slate-800 pb-8">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-amber-300">
          <HelpCircle className="h-4 w-4" />
          Frequently Asked Questions
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Plain-English Answers About Private AI
        </h1>
        <p className="mt-4 text-base text-slate-300">
          Straight answers on equipment, pricing, our free printable e-book, and how free
          open-weight AI models work.
        </p>
      </div>

      {/* Beginner Section */}
      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold text-white">
          For Business Owners &amp; Beginners
        </h2>
        <div className="mt-4 space-y-3">
          {BEGINNER_FAQS.map((item, idx) => {
            const key = `b-${idx}`;
            const isOpen = openKey === key;
            return (
              <div key={key} className="glass-panel rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggle(key)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
                >
                  <span className="font-display text-base font-semibold text-white sm:text-lg">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-amber-300 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800/80 px-6 py-4 text-base leading-relaxed text-slate-300">
                    <p>{item.a}</p>
                    {item.link && (
                      <div className="mt-3">
                        <a
                          href={item.link.to}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(item.link!.to);
                          }}
                          className="text-sm font-semibold text-emerald-400 hover:text-emerald-300"
                        >
                          {item.link.label}
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Brief Technical Section */}
      <section className="mt-14">
        <h2 className="font-display text-xl font-bold text-white">
          Quick Technical &amp; Protocol Notes
        </h2>
        <div className="mt-4 space-y-3">
          {TECHNICAL_FAQS.map((item, idx) => {
            const key = `t-${idx}`;
            const isOpen = openKey === key;
            return (
              <div key={key} className="glass-panel rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => toggle(key)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
                >
                  <span className="font-display text-base font-semibold text-white sm:text-lg">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-emerald-400 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-800/80 px-6 py-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                    <p>{item.a}</p>
                    {item.link && (
                      <div className="mt-3">
                        <a
                          href={item.link.to}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(item.link!.to);
                          }}
                          className="text-sm font-semibold text-emerald-400 hover:text-emerald-300"
                        >
                          {item.link.label}
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mt-14 glass-panel rounded-2xl p-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-xl font-bold text-white">Still have a question?</h3>
          <p className="mt-1 text-sm text-slate-300">
            Grab our free printable E-Book, run the 2-minute Hardware Finder, or send us a note.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigate('/guide');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-400/20"
          >
            <BookOpen className="h-4 w-4" />
            Free E-Book (PDF)
          </a>
          <a
            href="/contact"
            onClick={(e) => {
              e.preventDefault();
              navigate('/contact');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            Contact Us
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>
    </div>
  );
};
