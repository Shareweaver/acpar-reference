import React, { useCallback, useEffect, useState } from 'react';
import {
  KeyRound,
  ShieldCheck,
  ShieldAlert,
  GitBranch,
  Copy,
  Check,
  RefreshCw,
  Terminal,
  Sparkles,
  ChevronDown,
  Eye,
  Download,
  Upload,
} from 'lucide-react';
import { RoutePath } from '../config';
import { decodeProof, generateKeyFile, loadKeyFile, sha256Hex, signRequest, signStatement } from '../../acpar/core.js';

interface RegistryPageProps {
  navigate?: (to: RoutePath) => void;
}

type Tab = 'register' | 'verify' | 'ledger';

interface RegistrationResult {
  ok: boolean;
  did?: string;
  receipt?: { seq: number; leaf: string; leafHash: string; root: string };
  treeHead?: Record<string, unknown> | null;
  error?: string;
}

type KeyFile = Awaited<ReturnType<typeof generateKeyFile>>;

interface LedgerEntry {
  seq: number;
  created_at: string;
  event_type: string;
  did: string;
  leaf: string;
  leaf_hash: string;
}

interface LedgerData {
  stats: { total: number; active: number; revoked: number };
  logKey: string | null;
  treeHead: { payload: { size: number; root: string; time: string } } | null;
  root: string | null;
  entries: LedgerEntry[];
}

interface Anchor {
  anchoredAt: string;
  treeSize: number;
  files: string[];
}

const GATE_SNIPPET = `// Works with Cloudflare Workers, Deno, Bun, Hono, Next.js and similar.
// Signatures are checked on YOUR server. Nothing is sent to us.
import { createGate } from "./acpar/gate.js";

const gate = createGate({
  audience: "https://ai.example.com",   // your own address
  allow: ["did:acpar:..."],             // agents you accept
});

export default {
  async fetch(request) {
    const result = await gate(request);
    if (!result.ok) return Response.json(result, { status: 403 });
    return handleRequest(request, result.did);
  },
};`;

function leafProfile(entry: LedgerEntry): { name?: string; operator?: string; model?: string } {
  try {
    return JSON.parse(entry.leaf).statement.payload;
  } catch {
    return {};
  }
}

export const RegistryPage: React.FC<RegistryPageProps> = ({ navigate }) => {
  const [tab, setTab] = useState<Tab>('register');
  const [verifyGuideOpen, setVerifyGuideOpen] = useState(false);
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  // Register state
  const [agentName, setAgentName] = useState('');
  const [operatorOrg, setOperatorOrg] = useState('');
  const [modelName, setModelName] = useState('Qwen2.5-32B-Instruct');
  const [weightsHash, setWeightsHash] = useState('');
  const [keyFile, setKeyFile] = useState<KeyFile | null>(null);
  const [keySaved, setKeySaved] = useState(false);
  const [keyError, setKeyError] = useState('');
  const [scopeInput, setScopeInput] = useState('');
  const [regBusy, setRegBusy] = useState(false);
  const [regResult, setRegResult] = useState<RegistrationResult | null>(null);

  // Verify state
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyRes, setVerifyRes] = useState<{ status: number; body: Record<string, unknown> } | null>(
    null
  );

  // Ledger state
  const [ledger, setLedger] = useState<LedgerData | null>(null);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadLedger = useCallback(async () => {
    setLedgerLoading(true);
    try {
      const [ledgerRes, proofRes] = await Promise.all([
        fetch('/api/acpar/ledger'),
        fetch('/api/acpar/anchor'),
      ]);
      const d = (await ledgerRes.json()) as LedgerData & { ok?: boolean };
      if (d.ok) setLedger(d);
      const p = (await proofRes.json()) as { ok?: boolean; anchor?: Anchor | null };
      if (p.ok && p.anchor) setAnchor(p.anchor);
    } catch {
      // ignore
    } finally {
      setLedgerLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLedger();
  }, [loadLedger]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const createKey = async () => {
    setKeyError('');
    try {
      setKeyFile(await generateKeyFile());
      setKeySaved(false);
    } catch {
      setKeyError('This browser cannot create Ed25519 keys. Update it, or use: node acpar/cli.js keygen');
    }
  };

  const saveKey = () => {
    if (!keyFile) return;
    const href = URL.createObjectURL(
      new Blob([`${JSON.stringify(keyFile, null, 2)}\n`], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = href;
    a.download = `${keyFile.did.slice(10, 18)}-agent-key.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    setKeySaved(true);
  };

  const openKey = async (file: File | undefined) => {
    if (!file) return;
    setKeyError('');
    try {
      const parsed = JSON.parse(await file.text()) as KeyFile;
      await loadKeyFile(parsed);
      setKeyFile(parsed);
      setKeySaved(true);
    } catch {
      setKeyError('That is not a valid ACPAR key file.');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyFile) return;
    setRegBusy(true);
    setRegResult(null);
    try {
      const statement = await signStatement(await loadKeyFile(keyFile), 'register', window.location.origin, {
        name: agentName.trim(),
        operator: operatorOrg.trim(),
        model: modelName.trim(),
        weights: weightsHash.trim(),
        scope: scopeInput
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
      });
      const res = await fetch('/api/acpar/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(statement),
      });
      const data = (await res.json()) as RegistrationResult;
      setRegResult(data);
      if (data.ok) loadLedger();
    } catch {
      setRegResult({ ok: false, error: 'Network error contacting the registry.' });
    } finally {
      setRegBusy(false);
    }
  };

  const runTest = async (kind: 'good' | 'forged' | 'altered' | 'replayed') => {
    setVerifyBusy(true);
    setVerifyRes(null);
    try {
      const signer = await loadKeyFile(kind === 'forged' || !keyFile ? await generateKeyFile() : keyFile);
      const body = '{"prompt":"hello"}';
      const audience = 'https://demo-gate.example';
      const proof = decodeProof(await signRequest(signer, { url: `${audience}/v1/chat`, method: 'POST', body }));
      // The impostor claims your public identifier but does not have your key.
      if (kind === 'forged' && keyFile) proof.payload.did = keyFile.did;
      const send = async () =>
        fetch('/api/acpar/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            proof,
            audience,
            method: 'POST',
            path: '/v1/chat',
            bodySha256: await sha256Hex(kind === 'altered' ? '{"prompt":"changed"}' : body),
          }),
        });
      if (kind === 'replayed') await send();
      const res = await send();
      setVerifyRes({ status: res.status, body: (await res.json()) as Record<string, unknown> });
    } catch {
      setVerifyRes({ status: 0, body: { error: 'The test could not run in this browser.' } });
    } finally {
      setVerifyBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-slate-800 pb-8 lg:flex-row lg:items-end">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1 font-mono text-xs uppercase tracking-wider text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            ACPAR v1 Registry · Patent Pending
          </div>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            <code className="text-emerald-300">did:acpar</code> Registry Portal
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-300">
            Create an identity for an AI agent on your own computer, test the{' '}
            <strong className="text-white">&ldquo;Sentry at the Gate&rdquo;</strong>, and inspect the
            public log. Registering is optional: servers can accept your agent without us, and
            private servers never need to register.
          </p>
        </div>

        {/* Live Stats */}
        <div className="grid grid-cols-3 gap-3 shrink-0">
          <div className="glass-panel rounded-xl px-4 py-3 text-center">
            <div className="font-mono text-xl font-bold text-white">
              {ledger?.stats.total ?? 0}
            </div>
            <div className="font-mono text-[10px] uppercase text-slate-400">Registered</div>
          </div>
          <div className="glass-panel rounded-xl px-4 py-3 text-center">
            <div className="font-mono text-xl font-bold text-emerald-400">
              {ledger?.stats.active ?? 0}
            </div>
            <div className="font-mono text-[10px] uppercase text-slate-400">Active</div>
          </div>
          <div className="glass-panel rounded-xl px-4 py-3 text-center">
            <div className="font-mono text-xl font-bold text-amber-300">
              {ledger?.entries[0]?.seq ?? 0}
            </div>
            <div className="font-mono text-[10px] uppercase text-slate-400">Log Entries</div>
          </div>
        </div>
      </div>

      {/* Collapsible "Don't Trust Us — Verify It Yourself (60 Seconds)" Panel */}
      <div className="mt-6 rounded-2xl border border-emerald-500/35 bg-emerald-500/5">
        <button
          type="button"
          onClick={() => setVerifyGuideOpen((v) => !v)}
          aria-expanded={verifyGuideOpen}
          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <Eye className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="font-display text-sm font-bold text-white sm:text-base">
              Don&apos;t Trust Us — Verify It Yourself (60 Seconds)
            </span>
            <span className="hidden rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] uppercase text-emerald-300 sm:inline-block">
              Zero Telemetry · Client-Side Keys
            </span>
          </div>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${
              verifyGuideOpen ? 'rotate-180' : ''
            }`}
          />
        </button>
        {verifyGuideOpen && (
          <div className="border-t border-emerald-500/20 px-5 py-4 text-xs leading-relaxed text-slate-300 space-y-2.5">
            <p className="text-slate-400">
              We expect security researchers and skeptics not to take our word for it. Prove that
              private keys never leave your browser and zero hidden telemetry is running:
            </p>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                Open <code className="text-emerald-300">https://openweightsource.com/registry</code>{' '}
                in an incognito window.
              </li>
              <li>
                Open <strong className="text-white">DevTools → Network</strong> tab (
                <code>F12</code> or <code>Cmd+Opt+I</code>).
              </li>
              <li>
                Click <strong className="text-white">Create a New Key</strong> and confirm that{' '}
                <strong className="text-emerald-300">zero network requests</strong> fire.
              </li>
              <li>
                Register, then inspect the request. It holds your public identifier and a signature,
                never the <code>privateKeyJwk</code> from your key file.
              </li>
              <li>
                In Tab 2, run <strong className="text-white">Impostor</strong>. It uses your public
                identifier without your key, and must return{' '}
                <code className="text-rose-300">HTTP 403</code>.
              </li>
            </ol>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              {navigate ? (
                <button
                  type="button"
                  onClick={() => navigate('/transparency')}
                  className="font-semibold text-emerald-400 hover:underline cursor-pointer"
                >
                  Open Full Transparency Page &amp; AI Code Audit →
                </button>
              ) : (
                <a href="/transparency" className="font-semibold text-emerald-400 hover:underline">
                  Open Full Transparency Page &amp; AI Code Audit →
                </a>
              )}
              <a
                href="/api/acpar/anchor"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-sky-400 hover:underline"
              >
                Inspect /api/acpar/anchor →
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="mt-8 flex flex-wrap gap-2">
        {(
          [
            ['register', '1. Create & Register', KeyRound],
            ['verify', '2. Test the Gate', ShieldCheck],
            ['ledger', '3. Public Log', GitBranch],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
              tab === id
                ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Tab 1: Register */}
      {tab === 'register' && (
        <section className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleRegister}
            className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5 lg:col-span-7"
          >
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Register an Open-Weight Agent ($0)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Your browser signs this form with your key. The name, operator and model are what you
                say they are: nobody checks them, and the public log shows them permanently.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="r-agent" className="block text-xs font-semibold text-slate-300">
                  Agent Name *
                </label>
                <input
                  id="r-agent"
                  type="text"
                  required
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="e.g., Hugh-Support-Node-01"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="r-org" className="block text-xs font-semibold text-slate-300">
                  Operator / Organization *
                </label>
                <input
                  id="r-org"
                  type="text"
                  required
                  value={operatorOrg}
                  onChange={(e) => setOperatorOrg(e.target.value)}
                  placeholder="e.g., ShareWeaver LLC"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div>
                <label htmlFor="r-model" className="block text-xs font-semibold text-slate-300">
                  Open-Weight Model *
                </label>
                <input
                  id="r-model"
                  type="text"
                  required
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="Qwen2.5-32B-Instruct / Llama-3.3-70B / Amazon-Ergo"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-950/60 p-4">
              <div className="text-xs font-semibold text-slate-300">Your Agent&apos;s Key *</div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={createKey}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Create a New Key
                </button>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  Open a Key File
                  <input
                    type="file"
                    accept=".json"
                    className="sr-only"
                    onChange={(e) => openKey(e.target.files?.[0])}
                  />
                </label>
                {keyFile && (
                  <button
                    type="button"
                    onClick={saveKey}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {keySaved ? 'Save Again' : 'Save Your Secret Key'}
                  </button>
                )}
              </div>
              {keyFile && (
                <p className="mt-3 break-all font-mono text-[11px] text-emerald-300">{keyFile.did}</p>
              )}
              {keyFile && !keySaved && (
                <p className="mt-2 text-xs text-amber-200">
                  Save the key before you register. We never see it, so we cannot recover it.
                </p>
              )}
              {keyError && <p className="mt-2 text-xs text-rose-300">{keyError}</p>}
            </div>

            <div>
              <label htmlFor="r-hash" className="block text-xs font-semibold text-slate-300">
                Model Weights Fingerprint *
              </label>
              <input
                id="r-hash"
                type="text"
                required
                value={weightsHash}
                onChange={(e) => setWeightsHash(e.target.value)}
                placeholder="sha256:...   (run: node acpar/cli.js weights <model folder>)"
                pattern="sha256:[0-9a-f]{64}"
                title="sha256: followed by 64 lowercase hex characters"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 font-mono text-xs text-amber-200 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="r-scope" className="block text-xs font-semibold text-slate-300">
                Capability Scope (comma-separated)
              </label>
              <input
                id="r-scope"
                type="text"
                value={scopeInput}
                onChange={(e) => setScopeInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 font-mono text-xs text-slate-200 focus:border-emerald-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={regBusy || !keyFile || !keySaved}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              {regBusy ? 'Signing...' : 'Sign and Register'}
            </button>
          </form>

          {/* Output Panel */}
          <div className="lg:col-span-5 space-y-4">
            {regResult ? (
              regResult.ok ? (
                <div className="glass-panel rounded-2xl border-emerald-500/45 p-6 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    REGISTERED IN THE PUBLIC LOG
                  </div>
                  <div>
                    <div className="font-mono text-[11px] uppercase text-slate-400">
                      IDENTIFIER
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#05080d] px-3 py-2 font-mono text-xs text-emerald-300">
                      <span className="truncate">{regResult.did}</span>
                      <button
                        type="button"
                        onClick={() => copyText('did', regResult.did || '')}
                        className="shrink-0 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {copiedId === 'did' ? (
                          <Check className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[11px] uppercase text-slate-400">
                      RECEIPT (LOG ENTRY #{regResult.receipt?.seq})
                    </div>
                    <pre className="mt-1 max-h-64 overflow-auto rounded-lg border border-slate-800 bg-[#05080d] p-3 font-mono text-[11px] text-emerald-300">
                      <code>
                        {JSON.stringify(
                          {
                            receipt: regResult.receipt,
                            treeHead: regResult.treeHead,
                          },
                          null,
                          2
                        )}
                      </code>
                    </pre>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('verify');
                      runTest('good');
                    }}
                    className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
                  >
                    Test This Identity at &ldquo;Sentry at the Gate&rdquo; →
                  </button>
                </div>
              ) : (
                <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200">
                  {regResult.error}
                </div>
              )
            ) : (
              <div className="glass-panel rounded-2xl p-6 text-sm text-slate-300 space-y-3">
                <div className="font-mono text-xs uppercase text-amber-300">
                  How It Works
                </div>
                <p>
                  1. Your browser makes a key. The public half is your identifier. The secret half
                  stays in the file you save.
                </p>
                <p>2. Your browser signs the form, which proves you hold the key.</p>
                <p>
                  3. The signed form joins a public log that anyone can re-check with{' '}
                  <code className="text-sky-300">node acpar/cli.js audit</code>.
                </p>
                <p>4. Only your key can revoke this identity. We cannot.</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Tab 2: Live Sentry Verifier & Middleware */}
      {tab === 'verify' && (
        <section className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5 lg:col-span-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                Test the Gate
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Your browser signs a pretend request and sends the proof to{' '}
                <code>POST /api/acpar/verify</code>. The first test passes only if your key is
                registered here. The other three must always fail.
              </p>
            </div>

            {!keyFile && (
              <p className="text-sm text-amber-200">Create or open a key in Tab 1 first.</p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={verifyBusy || !keyFile}
                onClick={() => runTest('good')}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                Real Agent
              </button>
              <button
                type="button"
                disabled={verifyBusy || !keyFile}
                onClick={() => runTest('forged')}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4" />
                Impostor (Your ID, Wrong Key)
              </button>
              <button
                type="button"
                disabled={verifyBusy || !keyFile}
                onClick={() => runTest('altered')}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4" />
                Altered Request
              </button>
              <button
                type="button"
                disabled={verifyBusy || !keyFile}
                onClick={() => runTest('replayed')}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20 px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4" />
                Copied Request
              </button>
            </div>

            {verifyRes && (
              <div>
                <div
                  className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-xs font-bold ${
                    verifyRes.status === 200
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  HTTP {verifyRes.status} —{' '}
                  {verifyRes.status === 200 ? 'ALLOWED' : 'BLOCKED'}
                </div>
                <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-[#05080d] p-4 font-mono text-xs text-emerald-300">
                  <code>{JSON.stringify(verifyRes.body, null, 2)}</code>
                </pre>
              </div>
            )}
          </div>

          <div className="glass-panel rounded-2xl p-6 sm:p-8 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-mono text-xs uppercase text-amber-300">
                <Terminal className="h-4 w-4" />
                Add It to Your Own Server
              </div>
              <button
                type="button"
                onClick={() => copyText('mw', GATE_SNIPPET)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                {copiedId === 'mw' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Snippet
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Use this in your own code, or run <code>sentry-node</code> in front of Ollama or vLLM with
              no code at all. A Python version is included.
            </p>
            <pre className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-[#05080d] p-4 font-mono text-[11px] leading-relaxed text-sky-300">
              <code>{GATE_SNIPPET}</code>
            </pre>
          </div>
        </section>
      )}

      {/* Tab 3: Live Merkle Ledger */}
      {tab === 'ledger' && (
        <section className="mt-8 space-y-6">
          <div className="glass-panel rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="font-mono text-xs uppercase text-emerald-400">
                Latest Log State {ledger?.treeHead ? '(Signed)' : ledger?.root ? '(Not Signed)' : ''}
              </div>
              <div className="mt-1 font-mono text-xs text-white break-all">
                Root: {ledger?.root || '(No entries yet)'}
              </div>
              {anchor && (
                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-400">
                  <span>
                    Entry {anchor.treeSize} submitted to OpenTimestamps: {anchor.anchoredAt}
                  </span>
                  {anchor.files.map((file) => (
                    <a key={file} href={file} className="text-sky-400 hover:underline">
                      {file.split('/').pop()}
                    </a>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={loadLedger}
              disabled={ledgerLoading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/80 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-400 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ledgerLoading ? 'animate-spin' : ''}`} />
              Refresh Ledger
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/90 font-mono uppercase text-slate-400">
                  <th className="px-4 py-3">Entry</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Agent (Self-Declared)</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Entry Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-950/60 font-mono text-slate-200">
                {ledger && ledger.entries.length > 0 ? (
                  ledger.entries.map((entry) => {
                    const profile = leafProfile(entry);
                    return (
                      <tr key={entry.seq}>
                        <td className="px-4 py-3 text-amber-300">#{entry.seq}</td>
                        <td className="px-4 py-3 uppercase">{entry.event_type}</td>
                        <td className="px-4 py-3">
                          <span className="text-sky-300">{entry.did.slice(0, 26)}…</span>
                          {profile.name && (
                            <div className="font-sans text-[11px] text-slate-400">
                              {profile.name} · {profile.operator}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-300">{profile.model || '—'}</td>
                        <td className="px-4 py-3 text-slate-400">{entry.leaf_hash.slice(0, 18)}…</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center font-sans text-sm text-slate-400">
                      No agents registered yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
