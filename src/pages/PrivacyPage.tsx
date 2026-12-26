import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';

interface PrivacyPageProps {
  navigate: (to: RoutePath) => void;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({ navigate }) => {
  return (
    <article className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
      <div className="border-b border-slate-800 pb-8">
        <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
          Legal // Privacy Policy
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold text-white">Privacy Policy</h1>
        <p className="mt-3 text-sm text-slate-400">
          Effective Date: <strong className="text-slate-200">{CORPORATE_INFO.effectiveDate}</strong>{' '}
          · Operated by {CORPORATE_INFO.entity} ({CORPORATE_INFO.entityType})
        </p>
      </div>

      {/* Zero-Sale Callout */}
      <div className="mt-8 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Zero-Sale, Zero-Rental &amp; Zero-Brokerage Data Policy
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-emerald-100/90">
              {CORPORATE_INFO.entity} maintains a strict{' '}
              <strong>zero-sale, zero-rental, and zero-brokerage data policy</strong>. We never sell,
              rent, lease, trade, or broker your personal or business data to third parties, data
              brokers, or advertising networks—under any circumstances.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-10 space-y-8 text-sm leading-relaxed text-slate-300">
        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            1. Local-First Diagnostic Execution
          </h2>
          <p className="mt-2.5">
            The Beginner Diagnostic Funnel on <strong className="text-white">{CORPORATE_INFO.brand}</strong>{' '}
            runs locally inside your web browser. Your selections are not transmitted to external
            analytics brokers or ad trackers. Information is shared with {CORPORATE_INFO.entity} only
            if you voluntarily send us an inquiry via email or phone.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            2. Information You Voluntarily Provide
          </h2>
          <p className="mt-2.5">
            When you email{' '}
            <a href={`mailto:${CORPORATE_INFO.briefEmail}`} className="text-emerald-400 hover:text-emerald-300">
              {CORPORATE_INFO.briefEmail}
            </a>{' '}
            or{' '}
            <a href={`mailto:${CORPORATE_INFO.email}`} className="text-emerald-400 hover:text-emerald-300">
              {CORPORATE_INFO.email}
            </a>{' '}
            or call {CORPORATE_INFO.phoneDisplay} regarding hardware questions, planned services,
            or ACPAR protocol inquiries, we use your contact details and project
            requirements solely to respond to your request.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            3. Minimal Infrastructure Logs
          </h2>
          <p className="mt-2.5">
            Standard edge hosting and web server security logs (such as IP address, request timestamp,
            and HTTP status) may be processed temporarily to protect the Site against abuse, DDoS
            attacks, and unauthorized access. These technical logs are never sold, rented, or
            brokered.
          </p>
          <p>
            <strong className="text-white">Public registry:</strong> if you register a did:acpar
            identity, the name, operator, model and signature you submit are published in a permanent
            public log. They cannot be removed, so do not include personal information.
          </p>
        </section>

        <section>
          <h2 className="font-display text-xl font-semibold text-white">
            4. Data Retention &amp; Your Rights
          </h2>
          <p className="mt-2.5">
            You may request access to, correction of, or deletion of any direct correspondence or
            inquiry records held by {CORPORATE_INFO.entity} at any time by contacting{' '}
            <a href={`mailto:${CORPORATE_INFO.email}`} className="text-emerald-400 hover:text-emerald-300">
              {CORPORATE_INFO.email}
            </a>
            . Please also review our{' '}
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigate('/terms');
              }}
              className="text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
            >
              Terms of Service
            </a>
            .
          </p>
        </section>

        <section id="android-app">
          <h2 className="font-display text-xl font-semibold text-white">5. The ACPAR Android App</h2>
          <p className="mt-2.5">
            The app sends us nothing by itself. We receive data from it only if you write a report and
            send it. It has no account with us, no ads and no trackers.
          </p>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-5">
            <li>
              It keeps the address of your own server that you type, whether you switched on its
              warning, and how often that server did not answer. This stays on your phone. Removing
              the app deletes it.
            </li>
            <li>
              By itself it contacts only the address you typed, over an encrypted connection, to see
              whether your server answers.
            </li>
            <li>
              If you send a report, we receive what you wrote, the kind of report, the version of the
              app and, only if you typed it, your email address. We use it to look into the report
              and to answer you. We do not share it. To have a report deleted, write to the address
              below.
            </li>
            <li>
              Your server&apos;s page, the setup guide and the demo open in your browser. The setup
              guide is on GitHub, which has its own privacy policy. The demo is a page of this
              website, so section 3 applies to it. What you do in the demo stays in your browser.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
          <h2 className="font-display text-lg font-semibold text-white">6. Privacy Contact</h2>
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
