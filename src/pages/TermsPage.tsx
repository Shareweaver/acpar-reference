import React from 'react';
import { CORPORATE_INFO, RoutePath } from '../config';

interface LegalPageProps {
  navigate: (to: RoutePath) => void;
}

export const TermsPage: React.FC<LegalPageProps> = ({ navigate }) => {
  return (
    <article className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
      <div className="border-b border-slate-800 pb-8">
        <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
          Legal // Terms of Service
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold text-white">Terms of Service</h1>
        <p className="mt-3 text-sm text-slate-400">
          Effective Date: <strong className="text-slate-200">{CORPORATE_INFO.effectiveDate}</strong>{' '}
          · Operated by {CORPORATE_INFO.entity} ({CORPORATE_INFO.entityType})
        </p>
      </div>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-300">
        <section>
          <h2 className="font-display text-xl font-semibold text-white">1. Acceptance of Terms</h2>
          <p className="mt-2.5">
            By accessing or using <strong className="text-white">{CORPORATE_INFO.brand}</strong>{' '}
            (the &ldquo;Site&rdquo;), a product of {CORPORATE_INFO.entity} (a Wyoming limited
            liability company), you agree to be bound by these Terms of Service. If you do not
            agree, do not use the Site.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            2. Scope of Services &amp; Informational Guidance
          </h2>
          <p className="mt-2.5">
            The Site provides educational materials, open-source protocol documentation for ACPAR (
            <code className="text-emerald-300">did:acpar</code>), and an interactive Beginner
            Diagnostic Funnel designed to help individuals and businesses evaluate self-hosted
            open-weight AI options (DIY guides, custom component brokering inquiries, and hardware
            leasing introductions). Diagnostic outputs are informational recommendations only and do
            not constitute a binding quote, warranty, legal advice, or regulatory compliance
            certification.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            3. Hardware Brokering &amp; Leasing Introductions
          </h2>
          <p className="mt-2.5">
            Any custom hardware sourcing, assembly, tuning, or third-party hardware leasing
            arrangements initiated through contact with {CORPORATE_INFO.entity} are governed by
            separate written agreements executed between you and {CORPORATE_INFO.entity} or the
            applicable vetted leasing partner.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            4. Intellectual Property &amp; Open Protocol Specification
          </h2>
          <p className="mt-2.5">
            {CORPORATE_INFO.attribution} Except where explicitly designated as open-source under an
            accompanying open license, all website design, branding, text, and original visual assets
            are the property of {CORPORATE_INFO.entity}.
          </p>
          <p className="mt-2.5">
            <strong className="text-white">ACPAR is free for everyone,</strong> including companies and
            governments, and including commercial use. The code is under the MIT License. The patent license
            is worldwide, royalty-free and irrevocable, and ends only for someone who sues, claiming that
            ACPAR infringes their own patent. The full text is in{' '}
            <a href="/source/PATENT_NOTICE.md.txt" className="text-emerald-300 hover:underline">
              PATENT_NOTICE.md
            </a>
            . These licenses do not cover our names and logos.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            5. Disclaimer of Warranties &amp; Limitation of Liability
          </h2>
          <p className="mt-2.5">
            THE SITE AND ALL INFORMATION PROVIDED ARE OFFERED &ldquo;AS IS&rdquo; AND &ldquo;AS
            AVAILABLE&rdquo; WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED. TO THE MAXIMUM
            EXTENT PERMITTED BY LAW, {CORPORATE_INFO.entity.toUpperCase()} SHALL NOT BE LIABLE FOR
            ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES ARISING FROM YOUR
            USE OF THE SITE, SELF-HOSTED SOFTWARE, OR THIRD-PARTY HARDWARE.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            6. Governing Law &amp; Privacy
          </h2>
          <p className="mt-2.5">
            These Terms are governed by the laws of the State of Wyoming, United States, without
            regard to conflict-of-law principles. Please also review our{' '}
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate('/privacy');
              }}
              className="text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
            >
              Privacy Policy
            </a>
            , which details our strict zero-sale, zero-rental, and zero-brokerage data policy.
          </p>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <h2 className="font-display text-lg font-semibold text-white">7. Corporate Contact</h2>
          <p className="mt-2">
            <strong className="text-white">{CORPORATE_INFO.entity}</strong> ({CORPORATE_INFO.entityType})
            <br />
            {CORPORATE_INFO.address}
            <br />
            Email:{' '}
            <a
              href={`mailto:${CORPORATE_INFO.email}`}
              className="text-emerald-400 hover:text-emerald-300"
            >
              {CORPORATE_INFO.email}
            </a>
            <br />
            Phone:{' '}
            <a href={CORPORATE_INFO.phoneHref} className="text-emerald-400 hover:text-emerald-300">
              {CORPORATE_INFO.phoneDisplay}
            </a>
            <br />
            Hours: {CORPORATE_INFO.hours}
          </p>
        </section>
      </div>
    </article>
  );
};
