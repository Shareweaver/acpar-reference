import React from 'react';
import {
  ArrowRight,
  Mail,
  ShieldCheck,
  CheckCircle2,
  Home,
  Store,
  Music,
  FileText,
  BookOpen,
} from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';
import { RentVsOwnCalculator } from '../components/RentVsOwnCalculator';
import { SharePartnerButton } from '../components/SharePartnerButton';

interface BeginnerPageProps {
  navigate: (to: RoutePath) => void;
}

export const BeginnerPage: React.FC<BeginnerPageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-5xl px-6 py-16 lg:px-8">
      {/* Warm, Clear Header — Large Readable Typography */}
      <div className="rounded-3xl border border-amber-400/30 bg-gradient-to-b from-amber-500/10 via-slate-900/70 to-slate-950/90 p-8 sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-sm font-semibold text-amber-200">
          Plain-English Path · No Tech Jargon
        </div>

        <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl leading-tight">
          Own Your Own Business AI—Without Renting It Forever
        </h1>

        <p className="mt-5 text-lg leading-relaxed text-slate-200 sm:text-xl">
          You don&apos;t need to be a computer engineer to use AI safely in your business. Think of it
          like owning your own work truck instead of paying for a taxi every single day: you own
          the machine, keep it in your office or shop, and{' '}
          <strong className="text-white">your private records never leave your building.</strong>
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2.5 rounded-xl bg-amber-400 px-7 py-4 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
          >
            Take the 2-Minute Hardware Finder
            <ArrowRight className="h-5 w-5" />
          </a>
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigate('/guide');
            }}
            className="inline-flex items-center gap-2.5 rounded-xl border border-amber-400/50 bg-slate-900/90 px-6 py-4 text-base font-semibold text-amber-200 transition hover:bg-amber-400/10"
          >
            <BookOpen className="h-5 w-5" />
            Free Printable E-Book
          </a>
        </div>

        <div className="mt-5">
          <SharePartnerButton
            pageTitle="Own Your Own Business AI — Plain-English Guide"
            pagePath="/beginner"
          />
        </div>
      </div>

      {/* Interactive Rent vs. Own Cost Calculator */}
      <div className="mt-14">
        <RentVsOwnCalculator navigate={navigate} />
      </div>

      {/* Why Business Owners Switch — Simple Side-by-Side */}
      <section className="mt-14">
        <h2 className="font-display text-3xl font-bold text-white">
          Why Everyday Business Owners Choose Private AI
        </h2>
        <p className="mt-3 text-base text-slate-300">
          Big tech AI subscriptions charge you every month, change their rules overnight, and store
          your files on someone else&apos;s servers. Here is the simpler, safer alternative:
        </p>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              title: '1. Your Files Stay In-House',
              body: 'Invoices, customer lists, farm logs, contracts, and recordings stay on your own computer—never sold, rented, or shared with outside corporations.',
            },
            {
              title: '2. Works Even When Internet Drops',
              body: 'Because the AI lives in your own building, rural offices, farms, and shops can keep working smoothly even when broadband is slow or down.',
            },
            {
              title: '3. No Surprise Monthly Per-Seat Bills',
              body: 'Instead of paying per employee forever, you can start with our free guides and a computer you already own. Custom-built machines and leasing are planned, but not available yet.',
            },
          ].map((card) => (
            <div
              key={card.title}
              className="glass-panel rounded-2xl p-6"
            >
              <CheckCircle2 className="h-6 w-6 text-emerald-400" />
              <h3 className="mt-4 font-display text-xl font-semibold text-white">{card.title}</h3>
              <p className="mt-2.5 text-base leading-relaxed text-slate-300">{card.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Real-World Business Examples */}
      <section className="mt-16">
        <h2 className="font-display text-3xl font-bold text-white">
          Built for Real-World Work—Not Just Silicon Valley
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center gap-3 text-amber-300">
              <Home className="h-6 w-6" />
              <h3 className="font-display text-xl font-semibold text-white">
                Farms, Ranches &amp; Agriculture
              </h3>
            </div>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              Connect barn sensors, milking machines, or tractor maintenance logs locally, search
              equipment manuals offline, and track seasonal operations without needing fiber internet.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center gap-3 text-emerald-400">
              <Store className="h-6 w-6" />
              <h3 className="font-display text-xl font-semibold text-white">
                Laundromats, Shops &amp; Local Services
              </h3>
            </div>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              Organize supplier receipts, answer common customer questions automatically, track
              machine maintenance alerts, and simplify staff scheduling.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center gap-3 text-sky-300">
              <FileText className="h-6 w-6" />
              <h3 className="font-display text-xl font-semibold text-white">
                Small Offices
              </h3>
            </div>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              Search your own PDFs, summarize long documents, and draft letters on a computer in your
              office. Keep patient, payment, and legal case records off it unless an expert has checked
              your setup.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <div className="flex items-center gap-3 text-amber-300">
              <Music className="h-6 w-6" />
              <h3 className="font-display text-xl font-semibold text-white">
                Music Creators &amp; Independent Studios
              </h3>
            </div>
            <p className="mt-3 text-base leading-relaxed text-slate-300">
              Keep unreleased lyrics, masters, stem separation, and licensing contracts completely
              private on your own studio machine.
            </p>
          </div>
        </div>
      </section>

      {/* 3 Simple Steps */}
      <section className="mt-16 glass-panel rounded-3xl p-8 sm:p-10">
        <h2 className="font-display text-3xl font-bold text-white">
          How Getting Started Works (3 Simple Steps)
        </h2>
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            {
              step: 'Step 1',
              title: 'Answer Simple Questions',
              desc: 'Tell us what kind of business you run and your comfort level—takes about 2 minutes, with zero jargon.',
            },
            {
              step: 'Step 2',
              title: 'See Your Best Option',
              desc: 'We suggest free models and the size of machine that would suit you. It may be the one you already own.',
            },
            {
              step: 'Step 3',
              title: 'Own Your Setup',
              desc: 'Plug it in, keep your business data private, and call or email ShareWeaver LLC whenever you want help.',
            },
          ].map((item) => (
            <div key={item.step} className="rounded-2xl border border-slate-800 bg-slate-950/60 p-6">
              <div className="font-mono text-sm font-bold text-amber-300">{item.step}</div>
              <h3 className="mt-2 font-display text-xl font-semibold text-white">{item.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-slate-300">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-7 py-4 text-base font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Start the 2-Minute Hardware Finder
            <ArrowRight className="h-5 w-5" />
          </a>
        </div>
      </section>

      {/* Direct Brief & Email Card */}
      <section className="mt-14 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
              Have Specific Questions About Your Business Setup?
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Send Your Hardware Brief to {CORPORATE_INFO.entity}
            </h2>
            <p className="mt-2 text-base text-slate-300">
              Complete the 2-minute Hardware Finder or email your brief directly. We never sell,
              rent, or broker your contact information.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-200">
              <a
                href={`mailto:${CORPORATE_INFO.briefEmail}`}
                className="inline-flex items-center gap-2 text-emerald-300 hover:underline"
              >
                <Mail className="h-4 w-4" />
                {CORPORATE_INFO.briefEmail}
              </a>
            </div>
          </div>

          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-4 text-base font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Start 2-Minute Finder
            <ArrowRight className="h-5 w-5" />
          </a>
        </div>
      </section>
    </div>
  );
};
