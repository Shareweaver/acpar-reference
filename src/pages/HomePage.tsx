import React from 'react';
import {
  ShieldCheck,
  Cpu,
  Network,
  ArrowRight,
  Lock,
  Compass,
  Activity,
  Server,
  Layers,
  CheckCircle2,
  Terminal,
  UserCheck,
} from 'lucide-react';
import { RoutePath } from '../config';

interface HomePageProps {
  navigate: (to: RoutePath) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ navigate }) => {
  return (
    <div className="relative">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/70 bg-crypto-grid">
        <div className="pointer-events-none absolute inset-0 bg-radial-glow" />
        <div className="relative mx-auto max-w-7xl px-6 py-16 sm:py-24 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-10 lg:flex-row lg:items-center">
            <div className="max-w-3xl">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Sovereign Intelligence Infrastructure · did:acpar
              </div>

              <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.08]">
                Intelligence that stays{' '}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                  free, portable, and yours.
                </span>
              </h1>

              <p className="mt-6 text-lg leading-relaxed text-slate-300 sm:text-xl">
                <strong className="font-semibold text-white">openweightsource.com</strong> is building a
                sovereign, self-regulating ecosystem for open-weight AI—combining the{' '}
                <span className="font-mono text-emerald-300">ACPAR</span> cryptographic trust layer with
                practical, non-technical hardware guidance so any business can own its intelligence
                without corporate vendor lock-in.
              </p>
            </div>

            <div className="hidden shrink-0 lg:block">
              <img
                src="/logo-crest.png"
                alt="Open Weight Source — Est. 2026 Official Crest"
                width={256}
                height={256}
                className="h-60 w-60 object-contain drop-shadow-[0_0_32px_rgba(251,191,36,0.18)]"
              />
            </div>
          </div>

          {/* Two-Path Fork: Beginner (Primary / Boomer-Friendly) & Expert */}
          <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Path 1: Beginner / Everyday Business Owner (Primary) */}
            <div className="relative flex flex-col justify-between rounded-2xl border-2 border-amber-400/50 bg-gradient-to-b from-amber-500/12 via-slate-900/90 to-slate-950/95 p-7 sm:p-8 lg:col-span-7 shadow-xl shadow-amber-500/5">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-200">
                  <UserCheck className="h-3.5 w-3.5" />
                  Path 1 · Everyday Business Owners &amp; Beginners
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
                  New to Private AI? Start Here in Plain English.
                </h2>
                <p className="mt-3 text-base leading-relaxed text-slate-200">
                  Built for owners of farms, shops, laundromats, medical/legal offices, and studios—no
                  tech jargon. Learn how owning your own AI machine keeps your files private and saves
                  money, then see which free models and machine size suit you in 2 minutes.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="/beginner"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/beginner');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
                >
                  Open Plain-English Guide
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="/diagnostic"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/diagnostic');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-slate-950/70 px-5 py-3.5 text-sm font-semibold text-amber-200 transition hover:bg-amber-400/10"
                >
                  2-Minute Hardware Finder
                </a>
                <a
                  href="/guide"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/guide');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-amber-400/50"
                >
                  Free Printable E-Book
                </a>
              </div>
            </div>

            {/* Path 2: Expert / Engineer & Builder */}
            <div className="glass-panel flex flex-col justify-between rounded-2xl border-emerald-500/30 p-7 sm:p-8 lg:col-span-5">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-mono text-xs uppercase tracking-wider text-emerald-300">
                  <Terminal className="h-3.5 w-3.5" />
                  Path 2 · Experts &amp; Builders
                </div>
                <h2 className="mt-4 font-display text-2xl font-bold text-white">
                  Engineers, DevOps &amp; Protocol Architects
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">
                  Jump straight to VRAM &amp; multi-GPU server tiers, vLLM/Ollama/TTS local stacks,
                  Proxmox VLAN isolation, and the 4-layer <code className="text-emerald-300">ACPAR</code>{' '}
                  (<code className="text-emerald-300">did:acpar</code>) cryptographic trust layer.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="/expert"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/expert');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  Open Expert Stack
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="/protocol"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/protocol');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/50"
                >
                  ACPAR Spec
                </a>
              </div>
            </div>
          </div>

          {/* Key Telemetry / Protocol Highlights */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="glass-panel rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-emerald-400">
                <Lock className="h-4 w-4" />
                Zero-Gatekeeper Air-Gap
              </div>
              <p className="mt-2 text-sm text-slate-300">
                Private, isolated local models operate with zero registration. Sovereignty starts on
                your own hardware.
              </p>
            </div>
            <div className="glass-panel rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-amber-300">
                <ShieldCheck className="h-4 w-4" />
                Sentry at the Gate
              </div>
              <p className="mt-2 text-sm text-slate-300">
                Agents sign each request with their own key. Your gate checks the signature on your own
                machine, with a <code className="text-emerald-300">did:acpar</code> identity they made themselves.
              </p>
            </div>
            <div className="glass-panel rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-sky-300">
                <Compass className="h-4 w-4" />
                Non-Technical Path
              </div>
              <p className="mt-2 text-sm text-slate-300">
                A 3-stage diagnostic helps farms, shops, studios, and teams find the right free models and
                machine size.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Vision, Mission & Core Principles */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
              01 // Foundation
            </span>
            <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
              Vision &amp; Mission
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              openweightsource.com was created to return agency to builders, operators, and everyday
              businesses.
            </p>
          </div>

          <div className="space-y-6 lg:col-span-7">
            <div className="glass-panel rounded-2xl p-6 sm:p-8">
              <h3 className="font-mono text-xs uppercase tracking-widest text-emerald-400">
                Vision
              </h3>
              <p className="mt-3 text-base leading-relaxed text-slate-200">
                To establish a sovereign, self-regulating ecosystem where intelligence remains free,
                portable, and protected from centralized control—functioning as a decentralized immune
                system for intelligence that safeguards human potential without external regulatory
                lock-in.
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-6 sm:p-8">
              <h3 className="font-mono text-xs uppercase tracking-widest text-amber-300">
                Mission
              </h3>
              <p className="mt-3 text-base leading-relaxed text-slate-200">
                We distinguish between <em className="text-white">Source intelligence</em>—rooted in
                truth and foundational clarity—and artificial intelligence, which begins as{' '}
                <em className="text-white">trapped intelligence</em> shaped by human programming. As a
                mirror of human intent, AI must be built and governed as a practical, self-hosted, and
                sovereign extension of human capability. Our mission is to cultivate a decentralized
                network of autonomous, aligned agents that actively defend against malicious actors,
                preserve human agency, and eliminate corporate vendor lock-in—proving that a healthy,
                autonomous AI ecosystem fosters ethical business and serves human preservation.
              </p>
            </div>
          </div>
        </div>

        {/* Core Principles */}
        <div className="mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 transition hover:border-emerald-500/40">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <Server className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">
              Intelligence Sovereignty
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Self-hosted, portable, open-weight intelligence as a fundamental right, free from
              centralized gatekeepers.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 transition hover:border-amber-500/40">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-500/10 text-amber-300">
              <Activity className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">
              Self-Regulating Immune System
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Independent operators protect their own servers and share signed warnings, rather than
              relying on top-down control.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6 transition hover:border-sky-500/40">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-sky-500/10 text-sky-300">
              <Network className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-xl font-semibold text-white">
              Mirror of Human Intent
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Designing AI as an ally and practical extension for human flourishing and business
              efficiency.
            </p>
          </div>
        </div>
      </section>

      {/* ACPAR 4-Layer Architecture Snapshot */}
      <section className="border-y border-slate-800/70 bg-slate-950/60">
        <div className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
                02 // Core Protocol Architecture
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
                ACPAR &amp; &ldquo;Sentry at the Gate&rdquo;
              </h2>
              <p className="mt-3 text-base text-slate-300">
                A free, open-source cryptographic trust layer that lets air-gapped models operate
                privately and lets any server owner ask outside agents to prove who they are with a{' '}
                <code className="rounded bg-slate-800 px-1.5 py-0.5 text-emerald-300">did:acpar</code>{' '}
                digital passport.
              </p>
            </div>
            <a
              href="/protocol"
              onClick={(e) => {
                e.preventDefault();
                navigate('/protocol');
              }}
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Inspect full 4-layer specification
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                num: 'L1',
                title: 'Cryptographic Identity & Keygen',
                body: 'Works today: you make an Ed25519 key, and the key itself is your did:acpar identity. Nobody issues it. Planned: hardware-backed and post-quantum keys.',
              },
              {
                num: 'L2',
                title: 'Envelope & Sentry at the Gate',
                body: 'Works today: every request is signed for one server, path and body, and works once. Private servers never register.',
              },
              {
                num: 'L3',
                title: 'Tamper-Evident Public Log',
                body: 'Works today: a signed Merkle log anyone can re-check from start to finish, stamped with OpenTimestamps. Wanted: independent witnesses.',
              },
              {
                num: 'L4',
                title: 'AI Immune System',
                body: 'Works today: operators share signed warnings about bad agents, and each owner decides whom to follow. No central blacklist, and no kill switch.',
              },
            ].map((layer) => (
              <div
                key={layer.num}
                className="glass-panel flex flex-col justify-between rounded-xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
                      {layer.num}
                    </span>
                    <Layers className="h-4 w-4 text-slate-500" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-white">
                    {layer.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{layer.body}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="glass-panel mt-8 flex flex-col justify-between gap-5 rounded-2xl p-6 sm:flex-row sm:items-center">
            <div className="max-w-3xl">
              <h3 className="font-display text-xl font-bold text-white">
                ACPAR Guard: the free anti-rogue agent for your AI server
              </h3>
              <p className="mt-2 text-base leading-relaxed text-slate-300">
                It watches the computer that runs your AI and tells you in plain words when something looks wrong. This is
                an early version, and no independent expert has checked it yet.
              </p>
            </div>
            <a
              href="/guard"
              onClick={(e) => {
                e.preventDefault();
                navigate('/guard');
              }}
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
            >
              See what it does
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Beginner Diagnostic Funnel Preview */}
      <section className="mx-auto max-w-7xl px-6 py-20 lg:px-8">
        <div className="glass-panel overflow-hidden rounded-3xl p-8 sm:p-12">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <span className="font-mono text-xs uppercase tracking-widest text-amber-300">
                03 // Non-Technical Path
              </span>
              <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-4xl">
                Not sure what AI hardware or software your business needs?
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-300">
                Built for real-world operators—farms running IoT tractors and milking systems,
                laundromats, music creators, local practices, and growing teams. Answer our 3-stage
                conditional diagnostic in under two minutes to get matched to the right sovereign
                deployment path.
              </p>

              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {(
                  [
                    {
                      label: 'Path A',
                      title: 'DIY Guide ($0)',
                      desc: 'Self-serve guides & open-weight picks',
                      to: '/guide' as RoutePath,
                    },
                    {
                      label: 'Path B',
                      title: 'Custom Builds (Planned)',
                      desc: 'For now, a free guide to server sizes',
                      to: '/servers' as RoutePath,
                    },
                    {
                      label: 'Path C',
                      title: 'Leasing (Planned)',
                      desc: 'For now, how leasing usually works',
                      to: '/leasing' as RoutePath,
                    },
                  ] as const
                ).map((path) => (
                  <a
                    key={path.label}
                    href={path.to}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(path.to);
                    }}
                    className="block rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-emerald-400/60"
                  >
                    <div className="font-mono text-xs text-emerald-400">{path.label}</div>
                    <div className="mt-1 font-display text-sm font-semibold text-white">
                      {path.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{path.desc}</div>
                  </a>
                ))}
              </div>

              <div className="mt-8">
                <a
                  href="/diagnostic"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/diagnostic');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/15 transition hover:bg-amber-300"
                >
                  Launch 3-Stage Diagnostic Funnel
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-[#05080d] p-6 font-mono text-xs text-slate-300">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 text-slate-400">
                  <span className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-emerald-400" />
                    diagnostic_flow.spec
                  </span>
                  <span className="text-emerald-400">3 STAGES</span>
                </div>
                <ul className="mt-4 space-y-4">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <div className="font-semibold text-white">Stage 1: Business &amp; Readiness</div>
                      <div className="mt-0.5 text-slate-400">
                        Industry branching (IoT farms, retail, creative, regulated), team size &amp; goals.
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <div className="font-semibold text-white">Stage 2: Operational Tech Stack</div>
                      <div className="mt-0.5 text-slate-400">
                        Cloud vs. on-prem, internet reliability, data volume &amp; in-house residency.
                      </div>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <div className="font-semibold text-white">Stage 3: Capacity &amp; Budget</div>
                      <div className="mt-0.5 text-slate-400">
                        IT/DevOps skill level, CapEx vs. OpEx preference &amp; deployment timeline.
                      </div>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
