import React, { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  Code2,
  Terminal,
  Copy,
  Check,
  Server,
  Globe,
  Lock,
  FileCode2,
  RefreshCw,
  ArrowRight,
  Cpu,
  AlertTriangle,
} from 'lucide-react';
import { RoutePath } from '../config';

interface TransparencyPageProps {
  navigate: (to: RoutePath) => void;
}

interface AnchorResponse {
  ok: boolean;
  anchor?: {
    anchoredAt: string;
    treeSize: number;
    sha256: string;
    calendar: string;
    files: string[];
  } | null;
}

const REPO = 'https://github.com/shareweaver/acpar-reference';

const START_HERE = ['KNOWN_LIMITATIONS.md', 'acpar/gate.js'];

const SOURCE_FILES = [
  { name: 'KNOWN_LIMITATIONS.md', desc: 'What this does not do, what was broken before, and what is only planned.' },
  { name: 'acpar/gate.js', desc: 'The check you can add to your own server. Runs entirely on your machine.' },
  { name: 'SPEC.md', desc: 'The exact message formats and checks, so anyone can write a compatible version.' },
  { name: 'SECURITY_LEVELS.md', desc: 'What each security level does and does not do. Only level 1 is complete.' },
  { name: 'acpar/core.js', desc: 'Keys, signatures, replay checks and the Merkle log. Used by everything else.' },
  { name: 'acpar/service.js', desc: 'The registry rules: register, revoke, verify and the public log.' },
  { name: 'acpar/webbotauth.js', desc: 'Accepts and makes Web Bot Auth signatures, the shared standard large AI companies use.' },
  { name: 'acpar/warnings.js', desc: 'Signed warnings that operators share with each other, with no central list.' },
  { name: 'acpar/witness.js', desc: 'Lets outsiders sign what they saw, so a registry cannot show people different logs.' },
  { name: 'acpar/mandates.js', desc: 'Signed permission slips: what an agent may do, where and until when.' },
  { name: 'acpar/badge.js', desc: 'A guard’s signed promise that it is watching an agent.' },
  { name: 'acpar/evidence.js', desc: 'Checks a private record of what agents did, and proves one entry without showing the rest.' },
  { name: 'acpar/ots.js', desc: 'Submits log states to public OpenTimestamps calendars.' },
  { name: 'acpar/connect.js', desc: 'Signs requests for ordinary apps, so they can use a protected server.' },
  { name: 'acpar/forward.js', desc: 'Passes a permitted request on and streams the answer back.' },
  { name: 'acpar/usbkey.js', desc: 'Signs with a key that stays on a USB key, so there is no key file to copy.' },
  { name: 'acpar/cli.js', desc: 'Command-line tool: make keys, sign requests and audit the entire log.' },
  { name: 'install.sh', desc: 'The one-command installer for Linux and Mac.' },
  { name: 'install.ps1', desc: 'The one-command installer for Windows.' },
  { name: 'acpar/easy.js', desc: 'The acpar command it installs: start, check, add and remove agents.' },
  { name: 'acpar/acpar.py', desc: 'The same request signing and checking for Python.' },
  { name: 'worker/index.js', desc: 'The Cloudflare Worker behind this website, including the contact form.' },
  { name: 'worker/store.js', desc: 'Database reads and writes for the Worker.' },
  { name: 'sentry-node/server.js', desc: 'The self-hosted gate. Can sit in front of Ollama or vLLM.' },
  { name: 'sentry-node/color.js', desc: 'The alert color of one server: green, yellow or red. A color can only make it stricter.' },
  { name: 'sentry-node/immune.js', desc: 'Puts agents that break the rules on hold, and counts signed reports about them.' },
  { name: 'sentry-node/owner.js', desc: 'Makes risky requests wait for your OK, signed on your phone or another device.' },
  { name: 'sentry-node/owner-page.html', desc: 'The page on that device, where you say yes or no.' },
  { name: 'sentry-node/owner-worker.js', desc: 'Shows a notification on that device when a message arrives.' },
  { name: 'sentry-node/push.js', desc: 'Encrypts alerts for your phone and hands them to its maker for delivery.' },
  { name: 'sentry-node/commands.js', desc: 'The short, fixed list of things you can do to your server from your phone.' },
  { name: 'sentry-node/store.js', desc: 'File storage for the self-hosted gate.' },
  { name: 'sentry-node/evidence.js', desc: 'Keeps that record on your own computer and sends only its fingerprint to be timestamped.' },
  { name: 'guard/README.md', desc: 'ACPAR Guard: what it watches, what it misses and how to run it.' },
  { name: 'guard/cli.js', desc: 'The guard’s commands.' },
  { name: 'guard/guard.js', desc: 'Runs each round of checks and, if you allow it, asks your gate for a hold.' },
  { name: 'guard/detect.js', desc: 'The guard’s fixed checks. No AI and no network.' },
  { name: 'guard/look.js', desc: 'What the guard reads on your computer. It changes nothing there.' },
  { name: 'guard/rules.js', desc: 'Checks signed rule updates, which are installed only if you ask.' },
  { name: 'guard/rules.json', desc: 'The words and limits the guard uses.' },
  { name: 'guard/opinion.js', desc: 'An optional second opinion from your own AI, which can only add concern.' },
  { name: 'NIST_ALIGNMENT.md', desc: 'How this compares with NIST’s ten design tenets, including what is missing.' },
  { name: 'src/pages/RegistryPage.tsx', desc: 'The registry page, where your browser makes and uses keys.' },
  { name: 'schema.sql', desc: 'Every database table.' },
  { name: 'SECURITY.md', desc: 'How to report a problem.' },
  { name: 'PATENT_NOTICE.md', desc: 'U.S. Provisional App. No. 64/229,326 and the patent license, free for everyone.' },
  { name: 'LICENSE', desc: 'MIT License.' },
].map((f) => ({ ...f, startHere: START_HERE.includes(f.name), href: `/source/${f.name.replace(/\//g, '-')}.txt` }));

const AI_AUDIT_PROMPT = `Audit the ACPAR source code. Assume the authors may be hostile.
${SOURCE_FILES.filter((f) => /\.(js|json|html|py|tsx|sql)$|SPEC|KNOWN/.test(f.name))
  .map((f) => `- https://openweightsource.com${f.href}`)
  .join('\n')}

Try to find:
1. Any way to pass the gate without the agent's private key, including forged, altered, replayed or redirected proofs.
2. Any code that sends a private key off the user's device.
3. Hidden telemetry, backdoors or outbound connections that are not documented. List every one.
4. Any way for the operator to rewrite the log, or to add or revoke an agent, without an audit noticing.
5. Any claim in SPEC.md or KNOWN_LIMITATIONS.md that the code does not support.
Quote the exact lines behind each finding, and say what you could not check.`;

const DOCKER_SELF_HOST_SNIPPET = `git clone ${REPO}.git
cd acpar-reference/sentry-node

# Put a gate in front of Ollama on this computer
PROTECT_URL=http://host.docker.internal:11434 docker compose up --build

# Or without Docker (Node.js 20+, nothing to install):
PROTECT_URL=http://127.0.0.1:11434 node server.js

# A request with no signature is refused with HTTP 403
curl -i http://127.0.0.1:8788/api/tags`;

const CLOUDFLARE_FORK_SNIPPET = `npm install
cp wrangler.jsonc.example wrangler.jsonc
npx wrangler d1 create my-acpar-registry
# Paste the returned database_id into wrangler.jsonc, then:
npx wrangler d1 execute my-acpar-registry --remote --file=schema.sql
node acpar/cli.js keygen --out log-key.json
npx wrangler secret put LOG_KEY < log-key.json
npm run deploy`;

export const TransparencyPage: React.FC<TransparencyPageProps> = ({ navigate }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [proofData, setProofData] = useState<AnchorResponse | null>(null);
  const [proofLoading, setProofLoading] = useState(false);

  const loadProof = useCallback(async () => {
    setProofLoading(true);
    try {
      const res = await fetch('/api/acpar/anchor');
      const data = (await res.json()) as AnchorResponse;
      if (data.ok) setProofData(data);
    } catch {
      // ignore network error
    } finally {
      setProofLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProof();
  }, [loadProof]);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8 space-y-14">
      {/* Hero */}
      <section className="border-b border-slate-800 pb-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1 font-mono text-xs uppercase tracking-wider text-emerald-300">
          <Eye className="h-3.5 w-3.5" />
          Open Source · Zero Telemetry · Self-Hostable
        </div>
        <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Don&apos;t Trust Us. <span className="text-emerald-400">Verify Every Line.</span>
        </h1>
        <p className="mt-5 max-w-3xl rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-lg leading-relaxed text-slate-100">
          <strong className="text-amber-300">The 10-second version:</strong> Think of ACPAR as a deadbolt for local AI.
          No key, no entry, and nobody gets a master copy, not even us.
        </p>
        <p className="mt-4 max-w-3xl text-lg leading-relaxed text-slate-300">
          Skepticism is healthy—in fact, it&apos;s the entire point of sovereign AI. Nobody should
          ever ask you to trust a black box, a central server, or a closed registry with your
          private hardware. That is why our code is open for inspection, our site runs{' '}
          <strong className="text-white">zero third-party trackers</strong>, and you can{' '}
          <strong className="text-emerald-300">
            have your own AI audit every file and run the entire stack on your own computers
          </strong>{' '}
          without routing a single packet through <code className="text-amber-300">openweightsource.com</code>.
        </p>

        {/* Three Non-Negotiable Guarantees */}
        <div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="glass-panel rounded-2xl p-5">
            <Lock className="h-5 w-5 text-emerald-400" />
            <h2 className="mt-3 font-display text-base font-bold text-white">
              No Outbound Connections by Default
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Private, local open-weight servers <strong className="text-slate-200">never</strong>{' '}
              need to register, phone home, or connect to this site. Zero installers, zero hidden
              agents, zero remote access.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <Cpu className="h-5 w-5 text-amber-300" />
            <h2 className="mt-3 font-display text-base font-bold text-white">
              Keys Never Leave Your Browser
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Ed25519 key generation on <code className="text-emerald-300">/registry</code> executes
              100% client-side via WebCrypto. Open DevTools → Network and watch{' '}
              <strong className="text-slate-200">0 requests</strong> fire.
            </p>
          </div>
          <div className="glass-panel rounded-2xl p-5">
            <Globe className="h-5 w-5 text-sky-400" />
            <h2 className="mt-3 font-display text-base font-bold text-white">
              Fork &amp; Host Anywhere on Earth
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
              Run our zero-dependency <code className="text-sky-300">sentry-node</code> on your own
              machine in 1 command, or deploy your own registry on your own infrastructure.
            </p>
          </div>
        </div>
      </section>

      {/* Section 1: Invite Your Own AI to Audit Our Code */}
      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
              Step 1 · Independent AI &amp; Human Code Audit
            </div>
            <h2 className="mt-1 font-display text-3xl font-bold text-white">
              Have Your Own AI Inspect Our Source Code
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
              Don&apos;t take our word for it. Copy the audit prompt below and hand our live source
              files to your own local LLM (Ollama, LM Studio, llama.cpp), Claude, ChatGPT, or
              Gemini—or read every line yourself right now.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText('ai-prompt', AI_AUDIT_PROMPT)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
          >
            {copiedId === 'ai-prompt' ? (
              <>
                <Check className="h-4 w-4" />
                Copied AI Audit Prompt
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy AI Audit Prompt
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#05080d] p-5 font-mono text-xs leading-relaxed text-emerald-300">
          <code>{AI_AUDIT_PROMPT}</code>
        </pre>

        {/* Direct Live Source Files Grid */}
        <div>
          <div className="mb-3 flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
            <FileCode2 className="h-4 w-4" />
            Live Auditable Source Files (Served Directly as Plain Text)
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SOURCE_FILES.map((file) => (
              <a
                key={file.name}
                href={file.href}
                target="_blank"
                rel="noopener noreferrer"
                className="glass-panel group flex flex-col justify-between rounded-xl p-4 transition hover:border-emerald-400/60"
              >
                <div>
                  {file.startHere && (
                    <p className="mb-2 text-xs font-semibold text-amber-300">Start here if you only have 2 minutes</p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-xs font-semibold text-emerald-300 group-hover:text-emerald-200">
                      {file.name}
                    </code>
                    <Code2 className="h-3.5 w-3.5 shrink-0 text-slate-500 group-hover:text-emerald-400" />
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{file.desc}</p>
                </div>
                <div className="mt-3 font-mono text-[11px] text-sky-400 group-hover:underline">
                  Inspect raw file →
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Section 2: 60-Second DevTools Verification */}
      <section className="glass-panel rounded-2xl border-emerald-500/35 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-amber-300">
              Step 2 · 60-Second Browser Proof
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Don&apos;t Trust Us — Verify It Yourself (60 Seconds)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/registry')}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 cursor-pointer"
          >
            Open Live /registry to Test
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-slate-300">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
              1
            </span>
            <span>
              Open <code className="text-emerald-300">https://openweightsource.com/registry</code>{' '}
              in an incognito / private browser window.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
              2
            </span>
            <span>
              Open <strong className="text-white">DevTools → Network</strong> tab (
              <code>F12</code> or <code>Cmd+Opt+I</code>) and clear the log.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
              3
            </span>
            <span>
              Click <strong className="text-white">Create a New Key</strong>, save it, then register.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
              4
            </span>
            <span>
              Confirm that making the key sends <strong className="text-emerald-300">nothing</strong>, and
              that the registration request never contains the <code>privateKeyJwk</code> from your
              key file.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-xs font-bold text-emerald-300">
              5
            </span>
            <span>
              In Tab 2, run <strong className="text-white">Impostor</strong>,{' '}
              <strong className="text-white">Altered Request</strong> and{' '}
              <strong className="text-white">Copied Request</strong>. Each must return{' '}
              <code className="text-rose-300">HTTP 403</code>.
            </span>
          </li>
        </ol>
      </section>

      {/* Section 3: Install on Your Own Computers Around the World */}
      <section className="space-y-6">
        <div>
          <div className="font-mono text-xs uppercase tracking-wider text-sky-400">
            Step 3 · Kill the Honeypot Argument Forever
          </div>
          <h2 className="mt-1 font-display text-3xl font-bold text-white">
            Install It on Your Own Computers Around the World
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
            Never rely on a single operator—not even us. Run your own standalone, fail-closed{' '}
            <strong className="text-white">Sentry Gatekeeper</strong> locally (no outbound
            connections by default), or fork and deploy your own independent registry node in under 5 minutes.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Docker / Pure Node Self-Hosting */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-emerald-400">
                <Server className="h-4 w-4" />
                Option A · Local Sentry Node (Docker or Pure Node)
              </div>
              <button
                type="button"
                onClick={() => copyText('docker', DOCKER_SELF_HOST_SNIPPET)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {copiedId === 'docker' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Zero external npm packages. Defaults to{' '}
              <code className="text-emerald-300">UPSTREAM_REGISTRY_URL=&quot;&quot;</code> so not a
              single packet leaves your LAN unless you explicitly configure a peer.
            </p>
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#05080d] p-4 font-mono text-[11px] leading-relaxed text-sky-300">
              <code>{DOCKER_SELF_HOST_SNIPPET}</code>
            </pre>
          </div>

          {/* 3-Step Cloudflare Fork */}
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-amber-300">
                <Terminal className="h-4 w-4" />
                Option B · Host Your Own Public Registry (3 Steps)
              </div>
              <button
                type="button"
                onClick={() => copyText('cf-fork', CLOUDFLARE_FORK_SNIPPET)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {copiedId === 'cf-fork' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Spin up an independent regional or community{' '}
              <code className="text-emerald-300">did:acpar</code> registry on your own Cloudflare
              account using our sanitized <code className="text-amber-200">wrangler.jsonc.example</code>.
            </p>
            <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#05080d] p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
              <code>{CLOUDFLARE_FORK_SNIPPET}</code>
            </pre>
          </div>
        </div>
      </section>

      {/* Section 4: OpenTimestamps */}
      <section className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
              Step 4 · Check the Log (No Token, No Blockchain of Our Own)
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Latest Log State Sent to OpenTimestamps
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Each new signed log state is submitted to public OpenTimestamps calendars, which commit it
              to Bitcoin some hours later. To check the log itself, run{' '}
              <code className="text-sky-300">
                node acpar/cli.js audit --registry https://openweightsource.com --state audit.json
              </code>
              . Run it again later, and it will report any rewritten history.
            </p>
          </div>
          <button
            type="button"
            onClick={loadProof}
            disabled={proofLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-400 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${proofLoading ? 'animate-spin' : ''}`} />
            Refresh Proof
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#05080d] p-4 space-y-2 font-mono text-xs text-slate-300">
          {proofData?.anchor ? (
            <>
              <div>Log entries: {proofData.anchor.treeSize}</div>
              <div>Submitted: {proofData.anchor.anchoredAt}</div>
              <div className="break-all">SHA-256: {proofData.anchor.sha256}</div>
              <div className="flex flex-wrap gap-4 pt-1">
                {proofData.anchor.files.map((file) => (
                  <a key={file} href={file} className="text-sky-400 hover:underline">
                    Download {file.split('/').pop()}
                  </a>
                ))}
              </div>
              <div className="text-slate-400">
                Check with: ots upgrade tree-head.json.ots, then ots verify tree-head.json.ots
              </div>
            </>
          ) : proofData && !proofLoading ? (
            <p>
              <strong>Awaiting first log state.</strong> No agents have been registered yet—the first OpenTimestamps
              proof will appear here automatically once the log records its first entry.
            </p>
          ) : (
            <span>
              {proofLoading ? 'Loading…' : 'The proof could not be loaded. Please try Refresh Proof again.'}
            </span>
          )}
        </div>
      </section>

      {/* Section 5: Why Decentralization Matters */}
      <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/10 via-slate-900/80 to-emerald-500/10 p-6 sm:p-10">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
          <AlertTriangle className="h-4 w-4" />
          Why Decentralization Matters Right Now
        </div>
        <h2 className="mt-2 font-display text-3xl font-bold text-white">
          No Single Point of Control
        </h2>
        <p className="mt-4 max-w-4xl text-base leading-relaxed text-slate-200 sm:text-lg">
          We don&apos;t want to own the world&apos;s AI traffic—we want it running on hardware nobody else can unplug.
          Audit the code, spin up your own Sentry node, and keep the keys in your own hands.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/download-llms')}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
          >
            Download Free Open-Weight LLMs
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/protocol')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-white transition hover:border-emerald-400 cursor-pointer"
          >
            Read ACPAR Technical Protocol
          </button>
        </div>
      </section>

      {/* Section 6: License, Royalty-Free Patent Pledge & Security Disclosure */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="glass-panel rounded-2xl p-5">
          <div className="font-mono text-xs uppercase text-emerald-400">MIT License</div>
          <h3 className="mt-2 font-display text-lg font-bold text-white">Open Reference Code</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            The ACPAR reference Worker, frontend, schema, anchoring script, and standalone{' '}
            <code>sentry-node</code> are published under the permissive MIT License.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <div className="font-mono text-xs uppercase text-amber-300">Patent License</div>
          <h3 className="mt-2 font-display text-lg font-bold text-white">
            Free for Everyone
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            ACPAR is U.S. Patent Pending (Provisional App. No. <code>64/229,326</code>). ShareWeaver
            LLC grants everyone a worldwide, royalty-free, irrevocable patent license, including for
            commercial use. It ends only for someone who sues over ACPAR.
          </p>
        </div>
        <div className="glass-panel rounded-2xl p-5">
          <div className="font-mono text-xs uppercase text-sky-400">Security Audits</div>
          <h3 className="mt-2 font-display text-lg font-bold text-white">
            Public Vulnerability Disclosure
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
            Found a bug or security concern? Email{' '}
            <a href="mailto:mybrief@openweightsource.com" className="text-emerald-300 hover:underline">
              mybrief@openweightsource.com
            </a>
            . We commit to publishing verified findings and patches openly.
          </p>
        </div>
      </section>
    </div>
  );
};
