import React from 'react';
import {
  Newspaper,
  ShieldCheck,
  ArrowRight,
  Mail,
  Phone,
  MapPin,
  Clock,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';

interface PressPageProps {
  navigate: (to: RoutePath) => void;
}

const COMPARISON_ROWS = [
  {
    dimension: 'Local Privacy',
    licensing:
      'Blurs the line between private software and public infrastructure, risking surveillance.',
    acpar: 'Air-Gapped Exemption: Offline, isolated local models require zero registration.',
  },
  {
    dimension: 'Enforcement Speed',
    licensing: 'Post-hoc audits, legal proceedings, and regulatory updates take months or years.',
    acpar: 'Checked on Arrival: A server that runs the gate refuses agents its owner has not allowed.',
  },
  {
    dimension: 'Market Fairness',
    licensing:
      'Compliance costs lock out small businesses, farms, creators, and independent builders.',
    acpar: 'Free Digital ID: Anyone can create a did:acpar identity on their own computer at zero cost.',
  },
  {
    dimension: 'Rogue Containment',
    licensing: 'Relies on centralized takedown orders and jurisdictional treaties that stall at borders.',
    acpar: 'Local Control: Each operator blocks an agent at once. Signed warnings can be shared between operators.',
  },
  {
    dimension: 'Accountability',
    licensing: 'Paper filings and static model certifications that drift as software updates.',
    acpar: 'Public Log: Registrations and revocations are signed, logged, and open for anyone to re-check.',
  },
];

export const PressPage: React.FC<PressPageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-5xl px-6 py-16 lg:px-8">
      {/* Page Header */}
      <div className="border-b border-slate-800 pb-8">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
          <Newspaper className="h-4 w-4" />
          Press, Policy &amp; Media · {CORPORATE_INFO.entity}
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Executive Policy Brief &amp; Newsroom
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300">
          Official position papers, media boilerplate, and press inquiries for{' '}
          <strong className="text-white">{CORPORATE_INFO.brand}</strong> and{' '}
          <strong className="text-white">{CORPORATE_INFO.entity}</strong>.
        </p>
      </div>

      {/* Published Press Release (PRLog — Dec 24, 2026) */}
      <article className="mt-10 glass-panel rounded-3xl border-amber-400/35 p-7 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-3.5 py-1 font-mono text-xs uppercase tracking-wider text-amber-300">
            <Newspaper className="h-3.5 w-3.5" />
            Press Release · PRLog Distribution
          </span>
          <span className="font-mono text-xs text-slate-400">
            SHERIDAN, Wyo. · December 24, 2026
          </span>
        </div>

        <h2 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl leading-tight">
          An Open-Source Patent-Pending &ldquo;Digital Passport&rdquo; for AI Safety
        </h2>
        <p className="mt-2 text-base italic text-slate-300">
          A new innovative security standard designed to stop rogue AI agents
        </p>

        <div className="mt-5 space-y-3 text-sm leading-relaxed text-slate-200 sm:text-base">
          <p>
            Following high-profile warnings around autonomous cyberattacks—including recent
            AI-assisted hacking incidents in Australia—American software company{' '}
            <strong className="text-white">ShareWeaver LLC</strong> today announced the live public
            launch of <strong className="text-white">ACPAR</strong>, the patent-pending Autonomous
            Cryptographic Protocol for Agent Registration (U.S. Provisional Patent Application No.
            64/229,326), an open-source, decentralized identity and security standard designed to
            stop rogue AI agents.
          </p>
          <p>
            The live <code className="text-emerald-300">did:acpar</code> registry and fail-closed
            verification gatekeeper are now operational at{' '}
            <a
              href="/registry"
              onClick={(e) => {
                e.preventDefault();
                navigate('/registry');
              }}
              className="text-emerald-300 underline underline-offset-4 hover:text-emerald-200"
            >
              openweightsource.com/registry
            </a>
            .
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <a
            href="https://prlog.org/13191928"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
          >
            Read Full Press Release on PRLog
            <ExternalLink className="h-4 w-4" />
          </a>
          <a
            href="/registry"
            onClick={(e) => {
              e.preventDefault();
              navigate('/registry');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            Inspect Live did:acpar Registry
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </article>

      {/* Featured Executive Policy Brief */}
      <article className="mt-10 glass-panel rounded-3xl p-7 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1 font-mono text-xs uppercase tracking-wider text-emerald-300">
            <FileText className="h-3.5 w-3.5" />
            Executive Pitch · ACPAR (Patent Pending)
          </span>
          <span className="font-mono text-xs text-slate-400">
            Published {CORPORATE_INFO.effectiveDate}
          </span>
        </div>

        <h2 className="mt-5 font-display text-3xl font-bold text-white sm:text-4xl leading-tight">
          Why Open AI Needs a Cryptographic Protocol, Not Government Licensing
        </h2>
        <p className="mt-3 text-lg italic text-slate-300">
          ACPAR replaces slow, top-down bureaucracy with a fast, sovereign, self-regulating immune
          system for networked AI agents.
        </p>

        {/* The Problem */}
        <section className="mt-8">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-300">
            The Problem with Mandated AI Licensing
          </h3>
          <p className="mt-3 text-base leading-relaxed text-slate-200">
            As autonomous AI agents move onto public networks, fear of rogue actors has pushed
            lawmakers toward centralized licensing regimes—requiring compute thresholds, government
            audits, and corporate gatekeepers. While well-intentioned, top-down licensing moves too
            slowly for software, entrenches Big Tech incumbents who can afford compliance overhead,
            and threatens the privacy of everyday people running open-weight models on their own
            hardware.
          </p>

          {/* Core Thesis Callout */}
          <div className="mt-6 rounded-2xl border-l-4 border-emerald-400 bg-emerald-500/10 p-5 sm:p-6">
            <p className="text-sm leading-relaxed text-emerald-100 sm:text-base">
              <strong className="text-white">Core Thesis:</strong> Just as the web chose open
              cryptography (<strong className="text-white">HTTPS/TLS</strong>) over government
              internet permits, the AI era requires an open protocol—not a bureaucracy.{' '}
              <strong className="text-white">ACPAR</strong> works like a lock for your own AI server:
              private servers stay completely free and unregistered, and any owner can ask visiting
              agents to prove which key they hold.
            </p>
          </div>
        </section>

        {/* Comparison Table */}
        <section className="mt-10">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
            ACPAR vs. Government-Mandated Licensing
          </h3>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full min-w-[600px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/90 text-xs font-mono uppercase tracking-wider text-slate-300">
                  <th className="px-4 py-3.5">Dimension</th>
                  <th className="px-4 py-3.5">Government-Mandated Licensing</th>
                  <th className="px-4 py-3.5 text-emerald-300">
                    ACPAR Protocol (openweightsource.com)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-slate-950/60">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.dimension} className="align-top">
                    <td className="px-4 py-4 font-semibold text-white whitespace-nowrap">
                      {row.dimension}
                    </td>
                    <td className="px-4 py-4 text-slate-400 leading-relaxed">{row.licensing}</td>
                    <td className="px-4 py-4 text-slate-200 leading-relaxed">{row.acpar}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* How the Decentralized Immune System Works */}
        <section className="mt-10">
          <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-sky-300">
            How the Decentralized Immune System Works
          </h3>
          <ol className="mt-4 space-y-4 text-sm leading-relaxed text-slate-200 sm:text-base">
            <li className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <strong className="text-white">
                1. Self-Made Identity (<code className="text-emerald-300">did:acpar</code>):
              </strong>{' '}
              An agent&apos;s identity is its own <code className="text-emerald-300">Ed25519</code> key, so it can
              prove it is the same agent every time. The operator and model names are self-declared and
              not checked. Hardware attestation is planned.
            </li>
            <li className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <strong className="text-white">2. Perimeter &ldquo;Sentry at the Gate&rdquo;:</strong>{' '}
              Any agent attempting to interact with external servers signs each request. The server checks the signature itself and applies its own rules. It
              can use its own allow list, its own registry, or ours. No central service is required.
            </li>
            <li className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <strong className="text-white">3. Tamper-Evident Public Log:</strong>{' '}
              Registrations and revocations go into a signed Merkle log that anyone can re-check.
              Prompts, answers and requests are never logged there.
            </li>
            <li className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <strong className="text-white">4. No Central Kill-Switch:</strong> Only the holder of a key can
              revoke it. ShareWeaver LLC cannot switch off anyone&apos;s agent. Operators can share signed warnings, and each one
              chooses whether to act on them.
            </li>
          </ol>
        </section>

        {/* What is ready */}
        <section className="mt-10 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-6">
          <h3 className="font-display text-xl font-semibold text-white">What Is Ready Today</h3>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-200 sm:text-base">
            ACPAR is early software, and nobody independent has audited it. We describe five security levels.
            Only level 1 is complete: a home or small-office server with everyday business information. Part of
            level 2 works. Clinics, banks, utilities, and government systems need levels that are not built, so
            please do not rely on ACPAR for them.
          </p>
        </section>

        {/* Win-Win */}
        <section className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
          <h3 className="font-display text-xl font-semibold text-white">
            A Win-Win for Builders, Businesses, and Regulators
          </h3>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
            ACPAR eliminates the false choice between innovation and safety. Small businesses and
            independent developers retain full sovereignty over their open-weight AI systems, and any server owner can ask outside agents to identify themselves. Nobody has to police local
            computers.
          </p>
          <div className="mt-5">
            <a
              href="/protocol"
              onClick={(e) => {
                e.preventDefault();
                navigate('/protocol');
              }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Read the full 4-layer ACPAR technical specification
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </section>
      </article>

      {/* Official Media Boilerplate & Press Contact */}
      <section className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-12">
        <div className="glass-panel rounded-2xl p-6 md:col-span-7">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="h-4 w-4" />
            Official Media Boilerplate
          </div>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">
            About {CORPORATE_INFO.brand} &amp; {CORPORATE_INFO.entity}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            <strong className="text-white">{CORPORATE_INFO.brand}</strong>, a product of{' '}
            <strong className="text-white">{CORPORATE_INFO.entity}</strong> (a Wyoming LLC), helps
            everyday businesses and independent builders deploy sovereign, self-hosted open-weight AI
            without corporate vendor lock-in. Alongside its non-technical hardware diagnostic funnel,{' '}
            {CORPORATE_INFO.entity} develops the open-source{' '}
            <strong className="text-white">ACPAR</strong> (<code className="text-emerald-300">did:acpar</code>)
            cryptographic trust layer and decentralized AI immune system, backed by a strict
            zero-sale, zero-rental, and zero-brokerage data policy.
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-6 md:col-span-5">
          <div className="font-mono text-xs uppercase tracking-wider text-amber-300">
            Media &amp; Policy Inquiries
          </div>
          <h2 className="mt-2 font-display text-xl font-semibold text-white">Press Contact</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
            <li className="font-semibold text-white">
              Media Relations — {CORPORATE_INFO.entity}
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-emerald-400" />
              <a
                href={`mailto:${CORPORATE_INFO.email}`}
                className="text-emerald-300 hover:underline"
              >
                {CORPORATE_INFO.email}
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-emerald-400" />
              <a href={CORPORATE_INFO.phoneHref} className="text-emerald-300 hover:underline">
                {CORPORATE_INFO.phoneDisplay}
              </a>
            </li>
            <li className="flex items-start gap-2 text-xs text-slate-400">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{CORPORATE_INFO.address}</span>
            </li>
            <li className="flex items-start gap-2 text-xs text-slate-400">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{CORPORATE_INFO.hours}</span>
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};
