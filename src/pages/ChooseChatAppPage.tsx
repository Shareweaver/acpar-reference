import React, { useMemo, useState } from 'react';
import {
  FolderSearch,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Server,
  BookOpen,
} from 'lucide-react';
import { RoutePath } from '../config';

interface ChooseChatAppPageProps {
  navigate: (to: RoutePath) => void;
}

type Audience = 'solo' | 'small-team' | 'company' | 'api-apps';
type Comfort = 'double-click' | 'guided' | 'devops';
type FileNeed = 'pdfs' | 'spreadsheets' | 'code' | 'chat-only';
type Isolation = 'shared' | 'workspaces';

interface ChatAppMatch {
  primary: string;
  runnerUp: string;
  engine: string;
  why: string;
  setupDifficulty: string;
}

function recommendChatApp(
  audience: Audience,
  comfort: Comfort,
  fileNeed: FileNeed,
  isolation: Isolation
): ChatAppMatch {
  if (audience === 'api-apps') {
    return {
      primary: 'vLLM + LiteLLM Gateway + Qdrant / pgvector',
      runnerUp: 'Ollama API + AnythingLLM Embedder',
      engine: 'vLLM (High-Throughput OpenAI-Compatible Server)',
      why: 'Gives all of your websites and apps one unified, drop-in OpenAI-compatible endpoint with local vector search and zero per-token cloud fees.',
      setupDifficulty: 'Technical / DevOps (Docker / Linux)',
    };
  }

  if (audience === 'solo' && comfort === 'double-click') {
    if (fileNeed === 'pdfs' || isolation === 'workspaces') {
      return {
        primary: 'AnythingLLM Desktop (All-in-One App)',
        runnerUp: 'LM Studio',
        engine: 'Built-in Local Engine (or Ollama)',
        why: 'Double-click installer for Windows or Mac—zero command line. Drag and drop PDFs, manuals, and receipts into separate folders and ask plain-English questions immediately.',
        setupDifficulty: 'Very Easy (5-minute desktop install)',
      };
    }
    return {
      primary: 'LM Studio (Desktop App)',
      runnerUp: 'Jan.ai / AnythingLLM Desktop',
      engine: 'Built-in GGUF / MLX Local Runner',
      why: 'The cleanest double-click desktop app for trying free open-weight models offline—looks and feels like a normal chat window with a built-in model downloader.',
      setupDifficulty: 'Very Easy (5-minute desktop install)',
    };
  }

  if (isolation === 'workspaces' && (fileNeed === 'pdfs' || fileNeed === 'spreadsheets')) {
    return {
      primary: 'AnythingLLM (Server / Docker) + Ollama',
      runnerUp: 'Open WebUI + Ollama',
      engine: 'Ollama (or vLLM for 15+ users)',
      why: 'Purpose-built for separate client, case, or department document workspaces with role permissions and exact source citations—ideal for clinics, law offices, accounting firms, and multi-property operators.',
      setupDifficulty: 'Moderate (Single Docker container on your AI box)',
    };
  }

  if (audience === 'company' || comfort === 'devops') {
    return {
      primary: 'Open WebUI + vLLM (with Private Vector RAG)',
      runnerUp: 'AnythingLLM Enterprise / Dify Self-Hosted',
      engine: 'vLLM + LiteLLM',
      why: 'Delivers a polished, ChatGPT-like browser portal for 15–100+ employees with SSO/role controls, high concurrent throughput, and fast company-wide file search.',
      setupDifficulty: 'Technical / IT-Managed (Docker Compose / Proxmox)',
    };
  }

  return {
    primary: 'Open WebUI + Ollama',
    runnerUp: 'AnythingLLM',
    engine: 'Ollama Local Runtime',
    why: 'The #1 community favorite for small offices and home servers—familiar ChatGPT-style web browser interface, built-in drag-and-drop PDF search, voice dictation, and multi-user accounts.',
    setupDifficulty: 'Easy–Moderate (Pre-loaded on our Path B custom builds)',
  };
}

const APP_COMPARISON = [
  {
    name: 'LM Studio',
    bestFor: '1 person wanting a dead-simple double-click desktop app.',
    fileSearch: 'Good for single PDFs & quick local chat.',
    cost: 'Free ($0)',
  },
  {
    name: 'AnythingLLM',
    bestFor: 'Organizing PDFs, manuals, and client records into separate private folders.',
    fileSearch: 'Best-in-class drag-and-drop workspaces & citations.',
    cost: 'Free Open-Source ($0)',
  },
  {
    name: 'Open WebUI + Ollama',
    bestFor: 'Small teams (2–25 people) wanting a familiar ChatGPT-like browser app.',
    fileSearch: 'Built-in document collections, web/voice tools & user logins.',
    cost: 'Free Open-Source ($0)',
  },
  {
    name: 'vLLM + LiteLLM + Vector DB',
    bestFor: 'Powering multiple websites, apps, or 25–200+ concurrent employees.',
    fileSearch: 'Enterprise-grade custom RAG (Qdrant / pgvector).',
    cost: 'Free Open-Source ($0)',
  },
];

export const ChooseChatAppPage: React.FC<ChooseChatAppPageProps> = ({ navigate }) => {
  const [audience, setAudience] = useState<Audience>('small-team');
  const [comfort, setComfort] = useState<Comfort>('double-click');
  const [fileNeed, setFileNeed] = useState<FileNeed>('pdfs');
  const [isolation, setIsolation] = useState<Isolation>('shared');
  const [submitted, setSubmitted] = useState(false);

  const match = useMemo(
    () => recommendChatApp(audience, comfort, fileNeed, isolation),
    [audience, comfort, fileNeed, isolation]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-amber-300">
          <FolderSearch className="h-4 w-4" />
          Interactive Selector · Local Chat &amp; Private File Search
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          What Chat App &amp; File Search Is Best for My Application?
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
          An AI model is the &ldquo;engine,&rdquo; and a Chat App is the &ldquo;dashboard&rdquo; you
          actually type into and drop your files into. Answer four quick questions below to get
          matched with the best free local app for your setup.
        </p>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-10 glass-panel rounded-3xl p-6 sm:p-9 space-y-8"
      >
        {/* Q1 */}
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            1. Who will be using this AI chat &amp; file search?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ['solo', 'Just Me (1 Person)', 'On my desktop, laptop, or personal AI box'],
                ['small-team', 'Small Office / Team (2–15 People)', 'Shared browser login on our office network'],
                ['company', 'Larger Department (15–100+ People)', 'Multi-user logins, roles & higher traffic'],
                ['api-apps', 'My Own Websites & Apps (API)', 'Connecting multiple software apps to one AI server'],
              ] as const
            ).map(([val, title, sub]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setAudience(val);
                  setSubmitted(false);
                }}
                className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                  audience === val
                    ? 'border-emerald-400 bg-emerald-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="text-sm font-semibold">{title}</div>
                <div className="mt-0.5 text-xs text-slate-400">{sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Q2 */}
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            2. How comfortable are you with installing software?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                ['double-click', 'Double-Click Only', 'As easy as installing Word or Zoom'],
                ['guided', 'Follow a Short Guide', 'Okay with basic setup or a pre-loaded box'],
                ['devops', 'IT / DevOps / Builder', 'Comfortable with Linux, Docker & APIs'],
              ] as const
            ).map(([val, title, sub]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setComfort(val);
                  setSubmitted(false);
                }}
                className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                  comfort === val
                    ? 'border-amber-400 bg-amber-400/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="text-sm font-semibold">{title}</div>
                <div className="mt-0.5 text-xs text-slate-400">{sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Q3 */}
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            3. What kind of files do you mainly want to search?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ['pdfs', 'PDFs, Manuals, Contracts & Receipts (Drag-and-Drop)'],
                ['spreadsheets', 'Spreadsheets, Invoices & Structured Business Records'],
                ['code', 'Software Codebases & Technical Documentation'],
                ['chat-only', 'Mostly Plain Chat, Letters & Writing (Minimal Files)'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setFileNeed(val);
                  setSubmitted(false);
                }}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition cursor-pointer ${
                  fileNeed === val
                    ? 'border-emerald-400 bg-emerald-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Q4 */}
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            4. Do you need separate private workspaces per client or department?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ['shared', 'No — One shared library is fine'],
                ['workspaces', 'Yes — Keep each client, case, or department isolated'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setIsolation(val);
                  setSubmitted(false);
                }}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition cursor-pointer ${
                  isolation === val
                    ? 'border-emerald-400 bg-emerald-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-7 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300 cursor-pointer"
          >
            Recommend My Best Chat App &amp; File Search
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>

      {/* Recommendation Output */}
      {submitted && (
        <section className="mt-8 rounded-3xl border-2 border-emerald-500/45 bg-gradient-to-b from-emerald-500/12 via-slate-900/90 to-slate-950/95 p-7 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1 font-mono text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              BEST CHAT APP &amp; FILE SEARCH MATCH
            </div>
            <span className="rounded-lg bg-amber-400/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
              SOFTWARE COST: $0 (OPEN-SOURCE / FREE)
            </span>
          </div>

          <h2 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
            {match.primary}
          </h2>
          <p className="mt-2.5 text-base leading-relaxed text-slate-200">{match.why}</p>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="font-mono text-[11px] uppercase text-slate-400">RUNNER-UP OPTION</div>
              <div className="mt-1 text-sm font-semibold text-white">{match.runnerUp}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="font-mono text-[11px] uppercase text-slate-400">AI ENGINE UNDER THE HOOD</div>
              <div className="mt-1 text-sm font-semibold text-emerald-300">{match.engine}</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="font-mono text-[11px] uppercase text-slate-400">SETUP EFFORT</div>
              <div className="mt-1 text-sm font-semibold text-amber-300">{match.setupDifficulty}</div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="/choose-llm"
              onClick={(e) => {
                e.preventDefault();
                navigate('/choose-llm');
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
            >
              <Sparkles className="h-4 w-4" />
              Next: Help Me Choose My LLM
            </a>
            <a
              href="/servers"
              onClick={(e) => {
                e.preventDefault();
                navigate('/servers');
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-white hover:border-amber-400"
            >
              <Server className="h-4 w-4 text-amber-300" />
              See Pre-Loaded Custom Servers
            </a>
            <a
              href="/diagnostic"
              onClick={(e) => {
                e.preventDefault();
                navigate('/diagnostic');
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-white hover:border-emerald-400"
            >
              2-Minute Hardware Finder
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </section>
      )}

      {/* Quick Comparison Table */}
      <section className="mt-14">
        <h2 className="font-display text-2xl font-bold text-white">
          At-a-Glance: Top Free Local Chat &amp; File Search Apps
        </h2>
        <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/90 font-mono text-xs uppercase text-slate-300">
                <th className="px-4 py-3.5">App / Stack</th>
                <th className="px-4 py-3.5">Best For</th>
                <th className="px-4 py-3.5">Private File Search (RAG)</th>
                <th className="px-4 py-3.5">Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-950/60 text-slate-200">
              {APP_COMPARISON.map((row) => (
                <tr key={row.name}>
                  <td className="px-4 py-3.5 font-semibold text-white">{row.name}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">{row.bestFor}</td>
                  <td className="px-4 py-3.5 text-xs text-slate-300">{row.fileSearch}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-emerald-300">{row.cost}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-7">
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigate('/guide');
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300 hover:text-amber-200"
          >
            <BookOpen className="h-4 w-4" />
            Read The Sovereign Machine (Free E-Book) →
          </a>
        </div>
      </section>
    </div>
  );
};
