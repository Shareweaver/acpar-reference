import React, { useState } from 'react';
import {
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  GitBranch,
  Activity,
  Lock,
  Globe,
  Ban,
  ArrowRight,
  Terminal,
  Scale,
  Network,
  AlertTriangle,
} from 'lucide-react';
import { RoutePath } from '../config';

interface ProtocolPageProps {
  navigate: (to: RoutePath) => void;
}

type HandshakeScenario = 'airgapped' | 'verified' | 'unregistered';

const SCENARIOS: Record<
  HandshakeScenario,
  {
    label: string;
    badge: string;
    badgeClass: string;
    decision: string;
    summary: string;
    envelope: string;
  }
> = {
  airgapped: {
    label: 'Air-Gapped / Local Model',
    badge: 'PRIVATE — NO REGISTRATION',
    badgeClass: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    decision: 'LOCAL EXECUTION ALLOWED (ZERO EXTERNAL HANDSHAKE)',
    summary:
      'Private, isolated servers operating inside your local perimeter never need to register or phone home. Nothing about them is sent to us.',
    envelope: `{
  "perimeter": "local-airgap",
  "acparRegistration": "not_required",
  "egress": "disabled",
  "sovereigntyMode": "self-hosted-private"
}`,
  },
  verified: {
    label: 'Outside Agent (Valid Signature)',
    badge: 'VERIFIED — ACCESS GRANTED',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    decision: 'ALLOW — SIGNATURE VALID AND AGENT PERMITTED',
    summary:
      'The agent signs this exact request with its private key. The gate checks the signature, server, path, body, time and one-time number on its own machine, then applies the owner’s rules.',
    envelope: `{
  "payload": {
    "type": "request",
    "did": "did:acpar:<64 hex characters: the public key>",
    "aud": "https://ai.example.com",
    "method": "POST",
    "path": "/v1/chat/completions",
    "body": "<SHA-256 of the request body>",
    "iat": 1798156800,
    "nonce": "<32 hex characters, used once>"
  },
  "sig": "<Ed25519 signature>"
}`,
  },
  unregistered: {
    label: 'Outside Agent (No Proof or Not Permitted)',
    badge: 'BLOCKED',
    badgeClass: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
    decision: 'BLOCK — REQUEST NEVER REACHES THE AI',
    summary:
      'A request with no signature, a copied or altered one, or one from an agent the owner has not permitted is refused with HTTP 403. The owner decides who is permitted.',
    envelope: `{
  "ok": false,
  "decision": "BLOCK",
  "reason": "Signature is not valid for this identifier."
}`,
  },
};

const LEVELS = [
  {
    number: 1,
    status: 'Built',
    who: 'A home server with your business information',
    against: 'Strangers, automated scans, and an agent that misbehaves or runs away.',
    adds: 'Only agents you named get in. Each has a request limit, and one that keeps breaking the rules is shut out. A private record shows what happened.',
  },
  {
    number: 2,
    status: 'Partly built',
    who: 'A small office with several people and agents',
    against: 'A stolen key file, or a careless insider.',
    adds: 'Built: risky requests wait for your OK on your phone. Built, but not yet tried with a real device: keys on a USB key that cannot be copied. Built but untested: an AI that cannot reach the internet. Planned: keys in a security chip.',
  },
  {
    number: 3,
    status: 'Planned',
    who: 'A company with customer, health or payment data',
    against: 'Organized criminals, or a dishonest insider.',
    adds: 'Two people for risky changes, records copied off the server, and an independent audit.',
  },
  {
    number: 4,
    status: 'Not possible yet',
    who: 'Hospitals, utilities and banks',
    against: 'Well-funded teams working for months.',
    adds: 'Officially tested encryption, hardware proof of what is running, and staff watching day and night.',
  },
  {
    number: 5,
    status: 'Not claimed',
    who: 'National security servers',
    against: 'The most capable governments.',
    adds: 'Only the responsible government can approve a system for this. Do not use ACPAR for it.',
  },
];

const LEVEL_STATUS: Record<string, string> = {
  Built: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  'Partly built': 'border-amber-400/40 bg-amber-400/10 text-amber-300',
};

export const ProtocolPage: React.FC<ProtocolPageProps> = ({ navigate }) => {
  const [scenario, setScenario] = useState<HandshakeScenario>('verified');
  const active = SCENARIOS[scenario];

  return (
    <div className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
            Protocol Specification // ACPAR v1
          </span>
          <span className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            Patent Pending
          </span>
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          ACPAR &amp; &ldquo;Sentry at the Gate&rdquo;
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-slate-300">
          A free, open-source cryptographic trust layer that allows air-gapped and local models to
          operate privately, and lets any server owner ask outside agents to prove who they are. An
          agent&apos;s <code className="text-emerald-300">did:acpar</code> identity is its own public key.
          You make it yourself. Nobody issues it, and registering it is optional.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <a
            href="/install"
            onClick={(e) => {
              e.preventDefault();
              navigate('/install');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            How to install it
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/registry"
            onClick={(e) => {
              e.preventDefault();
              navigate('/registry');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/50"
          >
            Open did:acpar Registry Portal
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/press"
            onClick={(e) => {
              e.preventDefault();
              navigate('/press');
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300 hover:text-amber-200"
          >
            Read Executive Policy Brief: ACPAR vs. Government Licensing
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Interactive Sentry at the Gate Simulator */}
      <section className="mt-12 glass-panel rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
              <Terminal className="h-4 w-4" />
              Interactive Perimeter Handshake Model
            </div>
            <h2 className="mt-1 font-display text-2xl font-semibold text-white">
              How &ldquo;Sentry at the Gate&rdquo; Evaluates Agents
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['airgapped', 'Air-Gapped Local', Lock],
                ['verified', 'Public Valid ID', Globe],
                ['unregistered', 'Unregistered / Rogue', Ban],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScenario(key)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                  scenario === key
                    ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-semibold ${active.badgeClass}`}
              >
                {active.badge}
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-white">
                {active.label}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{active.summary}</p>
            </div>
            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/70 p-4 font-mono text-xs text-slate-300">
              <span className="text-slate-500">GATE DECISION: </span>
              <span className="text-white">{active.decision}</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#05080d] p-5 font-mono text-xs leading-relaxed text-emerald-300">
              <code>{active.envelope}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* 4-Layer Architecture Breakdown */}
      <section className="mt-16 space-y-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-bold text-white">4-Layer Architecture</h2>
          <p className="mt-2 text-slate-400">
            What works today and what is only planned, layer by layer.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <article className="glass-panel rounded-2xl p-7">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
                Layer 01
              </span>
              <KeyRound className="h-5 w-5 text-emerald-400" />
            </div>
            <h3 className="mt-3 font-display text-2xl font-semibold text-white">Identity You Create Yourself</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>Your Ed25519 public key is your identifier, so anyone can check your signature without asking a registry.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>You can state your model&apos;s SHA-256 fingerprint. It is a claim you sign, not proof of what is running.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-amber-300">Planned</span>
                <span>Keys held in security hardware (TPM, HSM or TEE), and post-quantum signatures.</span>
              </li>
            </ul>
          </article>
          <article className="glass-panel rounded-2xl p-7">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-amber-300">
                Layer 02
              </span>
              <ShieldCheck className="h-5 w-5 text-amber-300" />
            </div>
            <h3 className="mt-3 font-display text-2xl font-semibold text-white">Signed Requests (&ldquo;Sentry at the Gate&rdquo;)</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>Each signature covers one server, method, path and body. It expires in two minutes and works once.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>The self-hosted Sentry can sit in front of Ollama, vLLM or any HTTP server, with no connection to us.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>
                  The self-hosted Sentry also accepts Web Bot Auth, the draft internet standard (built on RFC 9421) that
                  large AI companies are adopting for signed agents.
                </span>
              </li>
            </ul>
          </article>
          <article className="glass-panel rounded-2xl p-7">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-sky-300">
                Layer 03
              </span>
              <GitBranch className="h-5 w-5 text-sky-300" />
            </div>
            <h3 className="mt-3 font-display text-2xl font-semibold text-white">Tamper-Evident Public Log</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>Registrations and revocations are signed by the agent and stored in a Merkle log (RFC 6962 hashing).</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>One command re-checks the entire log and detects rewritten history. New log states are submitted to OpenTimestamps.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-amber-300">Planned</span>
                <span>The first independent witnesses. The software works today, and we need people other than us to run it.</span>
              </li>
            </ul>
          </article>
          <article className="glass-panel rounded-2xl p-7">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold uppercase tracking-widest text-emerald-400">
                Layer 04
              </span>
              <Activity className="h-5 w-5 text-emerald-400" />
            </div>
            <h3 className="mt-3 font-display text-2xl font-semibold text-white">Community Defense</h3>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>Every server owner sets their own rules. Only a key&apos;s holder can revoke it, so we have no kill-switch.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>A self-hosted gate can shut out an agent that keeps breaking the rules, and can ask for your OK before requests you marked as risky.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold uppercase text-emerald-400">Today</span>
                <span>Operators can publish signed warnings about bad agents. Each owner chooses whom to follow and how many must agree, and can overrule any warning.</span>
              </li>
            </ul>
          </article>
        </div>
      </section>

      {/* Five security levels */}
      <section id="levels" className="mt-20 space-y-8 border-t border-slate-800/80 pt-16">
        <div className="max-w-3xl">
          <h2 className="font-display text-3xl font-bold text-white">Five Security Levels</h2>
          <p className="mt-2 text-slate-300">
            How much protection you need depends on what you keep and who might want it. Each level adds to the one
            before. Level 1 is built. No level makes a server impossible to break into, and nobody independent has
            audited ACPAR yet.
          </p>
          <p className="mt-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-100">
            <strong className="text-white">Who it is for today:</strong> home and small-office servers with everyday
            business information, research labs, creators, and builders who want to keep their AI local. Please do not
            rely on it for clinics, banks, utilities, or anything that holds health, payment, or legal case records.
            Those need levels that are not built.
          </p>
        </div>

        <ol className="space-y-4">
          {LEVELS.map((level) => (
            <li key={level.number} className="glass-panel rounded-2xl p-6 lg:grid lg:grid-cols-12 lg:gap-6">
              <div className="lg:col-span-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-display text-xl font-bold text-white">Level {level.number}</span>
                  <span
                    className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                      LEVEL_STATUS[level.status] ?? 'border-slate-600 text-slate-300'
                    }`}
                  >
                    {level.status}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{level.who}</p>
              </div>
              <div className="mt-4 space-y-2 text-sm leading-relaxed text-slate-300 lg:col-span-8 lg:mt-0">
                <p>
                  <strong className="text-white">Meant to hold against:</strong> {level.against}
                </p>
                <p>
                  <strong className="text-white">{level.number === 5 ? 'What it takes:' : 'What it adds:'}</strong> {level.adds}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="glass-panel rounded-2xl p-7">
            <h3 className="font-display text-xl font-bold text-white">Your OK, on your phone</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              You choose which requests are risky, such as deleting a model. When an agent sends one, it waits. You see
              exactly what it asked for and approve it with your face, fingerprint or PIN. No answer means no. The same
              page has a button that stops every agent at once.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Early version: tried on one Android phone, and on no iPhone yet. It needs a web address with https.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-7">
            <h3 className="font-display text-xl font-bold text-white">An immune response</h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Agents and guards you chose can report a bad agent, and your gate stops answering it. One ordinary agent alone
              can never shut out another, because criminals would use that against good ones. You can overrule any of it.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              It only closes your own door. It never attacks or enters anyone else&apos;s computer.
            </p>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-7">
          <h3 className="font-display text-xl font-bold text-white">Modeled in part on your immune system</h3>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            We borrowed from nature&apos;s proven defense. Your gate is a barrier, like skin. Agents you chose can raise a
            shared alarm. A hold based on their reports ends after 24 hours, and one ordinary agent alone can never shut
            out another, which guards against the system attacking its own.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-400">
            It is not a copy. It does not learn on its own, because it follows fixed rules.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            The design of the signed request check also has a{' '}
            <a
              href="https://github.com/Shareweaver/acpar-reference/tree/main/formal"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-emerald-400 hover:text-emerald-300"
            >
              machine-checked proof
            </a>
            . It proves the design as modelled, not that the code has no mistakes, and no independent expert has checked
            it.
          </p>
        </div>

        <a
          href="https://github.com/Shareweaver/acpar-reference/blob/main/SECURITY_LEVELS.md"
          className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-300 hover:text-emerald-200"
        >
          Read how to turn on level 1, and what it cannot do
          <ArrowRight className="h-4 w-4" />
        </a>
      </section>

      {/* Section 5: Open-Source Licensing, Federated Operations & Sustainability */}
      <section className="mt-20 space-y-8 border-t border-slate-800/80 pt-16">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-amber-300">
            <Scale className="h-4 w-4" />
            Governance &amp; Sustainability // Free for Everyone
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold text-white">
            Open-Source Licensing &amp; Federated Operations
          </h2>
          <p className="mt-2 text-slate-300">
            Anyone may use ACPAR for free, and each operator runs their own gate.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Licensing */}
          <div className="glass-panel rounded-2xl p-7 space-y-4">
            <h3 className="font-display text-xl font-bold text-white">
              Free to Use, for Any Purpose
            </h3>
            <ul className="space-y-3 text-sm leading-relaxed text-slate-300">
              <li>
                <strong className="text-white">Free for everyone:</strong> Individuals, companies of any
                size, AI companies and governments may use ACPAR at no cost, in open-source and
                commercial products alike. You do not need to ask, sign anything or pay.
              </li>
              <li>
                <strong className="text-white">The code:</strong> The specification, the Sentry gate and
                this website&apos;s registry are published under the MIT License.
              </li>
              <li>
                <strong className="text-white">The patent:</strong> ACPAR is patent pending. ShareWeaver
                LLC grants everyone a worldwide, royalty-free, irrevocable license to it. The license
                ends only for someone who sues, claiming that ACPAR infringes their own patent.
              </li>
              <li>
                <strong className="text-white">The name:</strong> You are welcome to say that your product
                works with ACPAR. Please do not suggest that we made or endorse it.
              </li>
            </ul>
          </div>

          {/* Federated Perimeter Model */}
          <div className="glass-panel rounded-2xl p-7 space-y-4">
            <div className="flex items-center gap-2 text-emerald-400">
              <Network className="h-5 w-5" />
              <h3 className="font-display text-xl font-bold text-white">
                Decentralized Operations (Zero Global Datacenter Burden)
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              <strong className="text-white">Federated Perimeter Model:</strong> ShareWeaver LLC
              does not route or inspect global AI traffic. Anyone can run their own gate and their own
              registry on their own machines.
            </p>
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="font-mono font-semibold text-emerald-400">1. EVERYONE ($0)</div>
                <p className="mt-1 text-slate-300">
                  Free spec, self-hosted Sentry code, and standard registration.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="font-mono font-semibold text-amber-300">2. OPTIONAL PAID HELP</div>
                <p className="mt-1 text-slate-300">
                  Planned: hosting, dashboards and support for those who want them. Never required.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="font-mono font-semibold text-sky-300">
                  3. GOVERNMENTS
                </div>
                <p className="mt-1 text-slate-300">
                  The same free terms as everyone, for testing and research. ACPAR is not ready to protect
                  sensitive government systems.
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="font-mono font-semibold text-emerald-300">4. HARDWARE FUNNEL</div>
                <p className="mt-1 text-slate-300">
                  DIY guides ($0). Planned: custom-built open-weight servers and hardware leasing.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Proactive Risk Mitigation */}
      <section className="mt-20 space-y-6 border-t border-slate-800/80 pt-16">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
            <AlertTriangle className="h-4 w-4" />
            Hardening // Solving Problems Before They Exist
          </div>
          <h2 className="mt-2 font-display text-3xl font-bold text-white">
            Proactive Risk Mitigation
          </h2>
          <p className="mt-2 text-slate-300">
            To prevent early adoption bottlenecks and security disputes, the ACPAR roadmap addresses
            five foreseeable failure modes from day one:
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[
            {
              num: '01',
              title: 'Root Authority Capture ("Who Watches the Watchers?")',
              problem:
                'Governments and enterprises generally refuse to adopt a standard if a single private company or foreign nation holds an absolute "kill switch."',
              mitigation:
                'Today: identities are self-made, only the key holder can revoke one, and anyone can run their own registry. Planned: design the consortium validator set with multi-party quorum consensus (independent security researchers, industry stakeholders, and regional nodes).',
            },
            {
              num: '02',
              title: 'False-Positive Revocations ("Bricking a Legitimate Business")',
              problem:
                'An automated sentinel agent misreads a harmless traffic spike as rogue behavior and cuts off a business’s operations.',
              mitigation:
                'Today: nobody but the key holder can revoke an identity. Shared warnings expire, can be withdrawn, need several operators to agree by default, and can be overruled by each owner. A self-hosted gate alone only slows a busy agent down. Shut-outs based on reports end after 24 hours, and the owner can release any agent at once. Planned: a signed way for a shut-out agent to appeal.',
            },
            {
              num: '03',
              title: 'Older Hardware Exclusion (The Attestation Gap)',
              problem:
                'Everyday business servers and older consumer GPUs may not have enterprise-grade HSM/TEE chips.',
              mitigation:
                'Today: ordinary software keys work everywhere. Level 1 needs no special hardware. A key can also live on a USB key that signs without giving the secret away, which we have tested only with a simulated one. Planned: keys in a security chip, and hardware proof of what is running only at level 4.',
            },
            {
              num: '04',
              title: 'Protocol Spam & Sybil Attacks',
              problem:
                'Bad actors generate millions of free did:acpar IDs to flood the network or game sentinel voting.',
              mitigation:
                'Today: rate limits on our registry, and a private token for registering on self-hosted nodes. Being registered never means being trustworthy, so use an allow list to let in only the agents you name.',
            },
            {
              num: '05',
              title: 'Post-Quantum & Crypto-Agility',
              problem: 'Cryptographic algorithms eventually weaken as computing advances.',
              mitigation:
                'Today: Ed25519 only, with a version label in every signature so that a new version cannot be confused with an old one. Planned: a version that adds post-quantum ML-DSA.',
            },
          ].map((risk) => (
            <article
              key={risk.num}
              className={`glass-panel rounded-2xl p-6 ${risk.num === '05' ? 'md:col-span-2' : ''}`}
            >
              <div className="font-mono text-xs font-semibold text-amber-300">
                RISK MITIGATION {risk.num}
              </div>
              <h3 className="mt-2 font-display text-xl font-bold text-white">{risk.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                <strong className="text-rose-300">Problem:</strong> {risk.problem}
              </p>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                <strong className="text-emerald-300">Mitigation:</strong> {risk.mitigation}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mt-16 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-8 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="flex items-start gap-4">
          <ShieldAlert className="mt-1 h-6 w-6 shrink-0 text-emerald-400" />
          <div>
            <h3 className="font-display text-xl font-semibold text-white">
              Ready to deploy open-weight AI on your own infrastructure?
            </h3>
            <p className="mt-1 text-sm text-slate-300">
              Run our 3-stage Beginner Diagnostic Funnel to see which free guides,
              models, and machine size fit your operation.
            </p>
          </div>
        </div>
        <a
          href="/diagnostic"
          onClick={(e) => {
            e.preventDefault();
            navigate('/diagnostic');
          }}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          Start Diagnostic
          <ArrowRight className="h-4 w-4" />
        </a>
      </section>
    </div>
  );
};
