import React from 'react';
import {
  CalendarClock,
  ShieldCheck,
  ArrowRight,
  Compass,
  Wallet,
  RefreshCw,
  Building2,
  Info,
} from 'lucide-react';
import { PlannedNotice } from '../components/PlannedNotice';
import { RoutePath } from '../config';

interface LeasingPageProps {
  navigate: (to: RoutePath) => void;
}

const LEASE_EXAMPLES = [
  {
    tier: 'Beginner AI Box (24 GB VRAM)',
    purchase: '$2,200 – $3,500',
    monthly: '$85 – $145 / mo',
    bestFor: 'Solo owners, farms, shops & 1–5 person offices',
  },
  {
    tier: 'Intermediate AI Server (48 GB VRAM)',
    purchase: '$4,500 – $7,500',
    monthly: '$165 – $295 / mo',
    bestFor: 'Growing 5–25 person offices, clinics, studios',
  },
  {
    tier: 'Expert AI Server (96 GB VRAM)',
    purchase: '$9,000 – $16,000',
    monthly: '$325 – $620 / mo',
    bestFor: 'Engineering teams, agencies & field deployment leads',
  },
  {
    tier: 'Enterprise AI Server (192–384 GB+ VRAM)',
    purchase: '$25,000 – $65,000+',
    monthly: '$875 – $2,400+ / mo',
    bestFor: '50–500+ staff departments & high-security clusters',
  },
];

export const LeasingPage: React.FC<LeasingPageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-sky-300">
          <CalendarClock className="h-4 w-4" />
          Path C · Hardware Leasing · Planned
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Leasing an AI Machine: How It Could Work
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
          Want private, on-site open-weight AI without paying thousands upfront—or only need heavy
          AI compute for a temporary deployment? This page explains how leasing generally compares with
          buying, so you know what to ask.
        </p>
      </div>

      <PlannedNotice title="Leasing is planned, not available yet">
        We do not have a leasing partner today, so you cannot lease a machine through us. Everything
        on this page is general information. You can start now for free with a computer you already
        own.
      </PlannedNotice>

      {/* Credit & Underwriting Notice */}
      <section className="mt-10 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-6">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Pricing Depends on Credit Profile &amp; Lease Term
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
              Leasing companies usually set monthly payments based
              on <strong className="text-white">business and/or personal credit</strong>, time in
              business, down-payment structure, and term length (commonly 12, 24, or 36 months, with
              short-term project structures available for qualifying organizations). The figures
              below are our own rough 36-month estimates. No leasing company has quoted them, and
              they are not an offer.
            </p>
          </div>
        </div>
      </section>

      {/* Purchase vs. Leased Cost Comparison Table */}
      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">
              What Purchased Systems Cost When Leased
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Our 4 example server tiers, with our own rough guess at a monthly lease for each.
            </p>
          </div>
          <a
            href="/servers"
            onClick={(e) => {
              e.preventDefault();
              navigate('/servers');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 hover:text-amber-200"
          >
            Inspect full parts &amp; specs for all 4 tiers
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full min-w-[660px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/90 font-mono text-xs uppercase tracking-wider text-slate-300">
                <th className="px-4 py-3.5">AI Server Tier</th>
                <th className="px-4 py-3.5">Purchase (Estimate)</th>
                <th className="px-4 py-3.5 text-sky-300">Monthly Lease (Our Guess)*</th>
                <th className="px-4 py-3.5">Typical Operator</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950/60 text-slate-200">
              {LEASE_EXAMPLES.map((row) => (
                <tr key={row.tier}>
                  <td className="px-4 py-4 font-semibold text-white">{row.tier}</td>
                  <td className="px-4 py-4 font-mono text-xs text-slate-300">{row.purchase}</td>
                  <td className="px-4 py-4 font-mono text-sm font-semibold text-sky-300">
                    {row.monthly}
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-300">{row.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          * Our own rough 36-month estimates, assuming average-to-strong credit. A real leasing company
          sets the actual rate and the buyout option ($1 buyout or Fair Market Value). The open-weight
          models we list are free to download.
        </p>
      </section>

      {/* When Leasing Makes More Sense Than Buying */}
      <section className="mt-14">
        <h2 className="font-display text-3xl font-bold text-white">
          When Leasing Makes More Sense Than Buying
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="glass-panel rounded-2xl border-sky-400/30 p-6">
            <div className="flex items-center gap-2.5 text-sky-300">
              <Compass className="h-5 w-5" />
              <h3 className="font-display text-xl font-semibold text-white">
                Short-Term Field Deployments &amp; Recon Work
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Ideal for corporations or contractors deployed to a region for a defined project—such
              as <strong className="text-white">government or corporate reconnaissance</strong>,
              engineering site assessments, temporary field headquarters, disaster response, or
              seasonal operations. Deploy a private, air-gapped AI server on-site for the duration
              of the mission, wipe the drives cleanly when finished, and return the hardware instead
              of getting stuck owning surplus racks.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <Wallet className="h-5 w-5" />
              <h3 className="font-display text-xl font-semibold text-white">
                Preserving Cash Flow (OpEx vs. CapEx)
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Keep your working capital in your business instead of tying up $5,000–$50,000+ upfront.
              Many businesses prefer a predictable monthly operating expense (consult your CPA on
              potential Section 179 or operating lease tax treatment) while still eliminating per-seat
              cloud AI markups.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2.5 text-amber-300">
              <RefreshCw className="h-5 w-5" />
              <h3 className="font-display text-xl font-semibold text-white">
                Staying on Fresh GPU Generations
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              AI hardware improves rapidly every 24–36 months. Leasing lets fast-moving teams swap
              into newer, faster, more power-efficient GPUs at the end of a term without the hassle
              of reselling depreciated equipment.
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-6">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <Building2 className="h-5 w-5" />
              <h3 className="font-display text-xl font-semibold text-white">
                Piloting Private AI Before Buying Outright
              </h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Want to prove the ROI of an in-house AI server to your board, partners, or department
              first? A lease lets you try a dedicated unit, then exercise a buyout or scale up once the numbers speak for themselves.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mt-14 rounded-3xl border border-sky-400/30 bg-sky-500/5 p-8 sm:p-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-sky-300">
            <ShieldCheck className="h-4 w-4" />
            Start Today for Free
          </div>
          <h2 className="mt-2 font-display text-2xl font-bold text-white">
            See What Size of Machine You Would Need
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Our free 2-minute finder suggests models and a machine size. You may find that the computer
            you already own is enough.
          </p>
        </div>
        <a
          href="/diagnostic"
          onClick={(e) => {
            e.preventDefault();
            navigate('/diagnostic');
          }}
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-amber-400 px-6 py-4 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
        >
          Start Hardware Finder
          <ArrowRight className="h-4 w-4" />
        </a>
      </section>
    </div>
  );
};
