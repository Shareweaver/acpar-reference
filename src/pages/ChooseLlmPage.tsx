import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Cpu,
  Server,
  CalendarClock,
  BookOpen,
} from 'lucide-react';
import { RoutePath } from '../config';

interface ChooseLlmPageProps {
  navigate: (to: RoutePath) => void;
}

type UseCase = 'general' | 'files' | 'coding' | 'voice' | 'reasoning';
type HardwareTier = 'laptop' | 'starter' | 'intermediate' | 'powerhouse';
type Priority = 'speed' | 'balanced' | 'accuracy';

interface LlmRecommendation {
  primary: string;
  runnerUp: string;
  app: string;
  why: string;
  vramNeeded: string;
  serverMatch: string;
}

function pickLlm(
  useCase: UseCase,
  hardware: HardwareTier,
  priority: Priority
): LlmRecommendation {
  if (useCase === 'voice') {
    return {
      primary: 'Faster-Whisper (Speech-to-Text) + Fish Speech / Kokoro-82M (Voice) + Qwen 2.5 14B',
      runnerUp: 'Whisper.cpp + Chatterbox TTS + Llama 3.1 8B Instruct',
      app: 'Ollama + Open WebUI (with local audio pipeline)',
      why: 'Separates listening, speaking, and thinking into fast specialist open-weight models—eliminating monthly voice API bills completely offline.',
      vramNeeded: hardware === 'laptop' ? '8–16 GB RAM (CPU/Unified)' : '16–24 GB VRAM',
      serverMatch: 'Tier 1 Beginner AI Box (24 GB VRAM)',
    };
  }

  if (useCase === 'coding') {
    if (hardware === 'laptop') {
      return {
        primary: 'Qwen 2.5 Coder 7B Instruct (4-bit GGUF)',
        runnerUp: 'DeepSeek-Coder-V2 Lite',
        app: 'Ollama + Continue / LM Studio',
        why: 'Lightweight enough for an everyday laptop while still strong at writing scripts, SQL, and web code privately.',
        vramNeeded: '8–16 GB RAM',
        serverMatch: 'Existing PC or Tier 1 Beginner AI Box',
      };
    }
    if (hardware === 'starter') {
      return {
        primary: 'Qwen 2.5 Coder 32B Instruct (Quantized)',
        runnerUp: 'DeepSeek-R1 Distill Qwen 32B',
        app: 'Ollama or vLLM + Open WebUI',
        why: 'Widely considered the sweet-spot open-weight coding model for a single 24 GB GPU—fast, accurate, and zero code leaks.',
        vramNeeded: '24 GB VRAM',
        serverMatch: 'Tier 1 Beginner AI Box (24 GB VRAM)',
      };
    }
    if (hardware === 'powerhouse') {
      return {
        primary: 'Amazon Ergo (1.1T MoE · 55B Active · 1M Context) or Qwen 2.5 Coder 32B + DeepSeek-R1 70B',
        runnerUp: 'Llama 3.3 70B Instruct',
        app: 'vLLM / SGLang + LiteLLM (Shared Team API)',
        why: 'For multi-GPU enterprise clusters, Amazon Ergo (MXFP4/MXFP8) brings a massive 1-million-token context window built specifically for autonomous coding agents and multi-step tool workflows; for 96 GB Expert nodes, Qwen 2.5 Coder + DeepSeek-R1 70B delivers top speed.',
        vramNeeded: '96 GB (Expert) · 550+ GB Cluster (Amazon Ergo MXFP4)',
        serverMatch: 'Tier 3 Expert or Tier 4 Enterprise Cluster',
      };
    }
    return {
      primary: 'Qwen 2.5 Coder 32B (Full FP8) + DeepSeek-R1 Distill 70B',
      runnerUp: 'Llama 3.3 70B Instruct',
      app: 'vLLM + LiteLLM (Shared Team API)',
      why: 'Gives your whole engineering team fast autocomplete plus deep multi-file architectural reasoning concurrently.',
      vramNeeded: '48 GB VRAM',
      serverMatch: 'Tier 2 Intermediate AI Server',
    };
  }

  if (hardware === 'laptop') {
    return {
      primary: priority === 'accuracy' ? 'Qwen 2.5 14B Instruct (4-bit)' : 'Llama 3.1 8B Instruct',
      runnerUp: 'Mistral Nemo 12B / Gemma 2 9B',
      app: 'LM Studio or Ollama + AnythingLLM',
      why: 'Runs comfortably on an ordinary office PC or Mac without needing a dedicated server—great for getting your feet wet at $0.',
      vramNeeded: '8–16 GB RAM',
      serverMatch: 'Path A DIY (Your Existing PC)',
    };
  }

  if (hardware === 'starter') {
    if (useCase === 'reasoning' || priority === 'accuracy') {
      return {
        primary: 'DeepSeek-R1 Distill Qwen 32B',
        runnerUp: 'Qwen 2.5 32B Instruct',
        app: 'Ollama + Open WebUI',
        why: 'Thinks step-by-step through contracts, complex numbers, and business decisions while fitting cleanly on a single 24 GB GPU.',
        vramNeeded: '24 GB VRAM',
        serverMatch: 'Tier 1 Beginner AI Box (24 GB VRAM)',
      };
    }
    return {
      primary: useCase === 'files' ? 'Qwen 2.5 14B / 32B + Local Embeddings (RAG)' : 'Qwen 2.5 14B Instruct',
      runnerUp: 'Llama 3.1 8B / Mistral Small 24B',
      app: 'Ollama + Open WebUI (or AnythingLLM for drag-and-drop PDFs)',
      why: 'Snappy, plain-English writing and reliable private document search on a quiet single-GPU office machine.',
      vramNeeded: '16–24 GB VRAM',
      serverMatch: 'Tier 1 Beginner AI Box (24 GB VRAM)',
    };
  }

  if (hardware === 'intermediate') {
    return {
      primary: priority === 'speed' ? 'Qwen 2.5 32B Instruct (High-Speed)' : 'Llama 3.3 70B Instruct (Quantized)',
      runnerUp: 'Qwen 2.5 72B Instruct / DeepSeek-R1 Distill 70B',
      app: 'vLLM + Open WebUI (Multi-User)',
      why: '48 GB VRAM unlocks flagship 70B-class intelligence for 5–15 employees searching files, drafting proposals, and running office workflows simultaneously.',
      vramNeeded: '48 GB VRAM',
      serverMatch: 'Tier 2 Intermediate AI Server (48 GB VRAM)',
    };
  }

  return {
    primary: 'Llama 3.3 70B / Qwen 2.5 72B (Full Precision) + DeepSeek-R1 70B+',
    runnerUp: 'Mistral Large 2 (123B) / Frontier MoE Open-Weight Models',
    app: 'vLLM Cluster + LiteLLM Gateway + Private Vector DB',
    why: 'Maximum accuracy, massive context windows, and high concurrency across departments—rivaling top cloud APIs with 100% data sovereignty.',
    vramNeeded: '96–192 GB+ VRAM',
    serverMatch: 'Tier 3 Expert or Tier 4 Enterprise Server',
  };
}

const CHEAT_SHEET = [
  {
    name: 'Llama (Meta Open-Weight)',
    style: 'General-Purpose Workhorse',
    bestAt:
      'Everyday business writing, customer replies, plain-English summaries, and broad general knowledge. Easiest all-rounder for small offices.',
    sizes: '8B (Laptop/Starter) · 70B (Intermediate/Enterprise)',
  },
  {
    name: 'Qwen 2.5 (Alibaba Open-Weight)',
    style: 'Structured Data, Coding & File Search',
    bestAt:
      'Excels at spreadsheets, structured documents, coding (Qwen Coder), and accurate private file search (RAG) across manuals and receipts.',
    sizes: '7B / 14B / 32B (Starter) · 72B (Multi-User)',
  },
  {
    name: 'DeepSeek-R1 Distills',
    style: 'Step-by-Step Deep Reasoning',
    bestAt:
      'Shows its thinking step-by-step—ideal for contract review, math, complex logistics, and multi-step business planning.',
    sizes: '14B / 32B (Starter) · 70B+ (Expert/Enterprise)',
  },
  {
    name: 'Mistral / Mistral Small',
    style: 'Fast & Compact Efficiency',
    bestAt:
      'Snappy, concise responses with low hardware overhead—great when you want fast everyday chat without heavy VRAM demands.',
    sizes: '12B / 24B (Starter) · 123B (Expert/Enterprise)',
  },
  {
    name: 'Amazon Ergo (Frontier Open-Weight MoE)',
    style: '1.1T MoE (55B Active) · 1M Context Agentic Titan',
    bestAt:
      'Amazon Frontier Model Research’s December 2026 open-weight release built for autonomous software engineering, multi-step tool agents, and massive 1-million-token codebases or archives (runs on vLLM/SGLang in MXFP4/MXFP8).',
    sizes: 'Enterprise Multi-GPU Cluster (550+ GB VRAM quantized)',
  },
  {
    name: 'Faster-Whisper & Fish Speech / Kokoro',
    style: 'Specialist Voice & Audio Models',
    bestAt:
      'Offline phone/voicemail transcription (STT) and natural spoken voice (TTS) at $0/character—runs right alongside your main text LLM.',
    sizes: 'Lightweight — runs on 16–24 GB VRAM',
  },
];

export const ChooseLlmPage: React.FC<ChooseLlmPageProps> = ({ navigate }) => {
  const [useCase, setUseCase] = useState<UseCase>('general');
  const [hardware, setHardware] = useState<HardwareTier>('starter');
  const [priority, setPriority] = useState<Priority>('balanced');

  const rec = useMemo(() => pickLlm(useCase, hardware, priority), [useCase, hardware, priority]);

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
          <Sparkles className="h-4 w-4" />
          Interactive Selector · Free Open-Weight Models
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Help Me Choose My LLM
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
          Not sure which free open-weight AI model fits your work and computer? Pick three simple
          options below and we&apos;ll match you instantly—zero jargon, zero sign-up.
        </p>
      </div>

      {/* 3-Question Interactive Picker */}
      <section className="mt-10 glass-panel rounded-3xl p-6 sm:p-9 space-y-8">
        {/* Q1 */}
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            1. What do you mainly want your AI to help with?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ['general', 'Emails, Letters & Everyday Q&A'],
                ['files', 'Searching My Own PDFs, Manuals & Receipts'],
                ['coding', 'Coding, Scripts & Technical Work'],
                ['voice', 'Phone Notes, Dictation & Voice'],
                ['reasoning', 'Deep Analysis, Contracts & Math'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setUseCase(val)}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition cursor-pointer ${
                  useCase === val
                    ? 'border-emerald-400 bg-emerald-500/15 text-white'
                    : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Q2 */}
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            2. What kind of computer or server will run it?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ['laptop', 'Everyday Laptop or Office PC', '8–16 GB RAM, no dedicated AI GPU'],
                ['starter', 'Beginner AI Box (Tier 1)', '16–24 GB VRAM (1× GPU)'],
                ['intermediate', 'Multi-User Server (Tier 2)', '48 GB VRAM (5–25 people)'],
                ['powerhouse', 'Expert / Enterprise Server (Tier 3–4)', '96 GB+ VRAM (heavy/team scale)'],
              ] as const
            ).map(([val, title, sub]) => (
              <button
                key={val}
                type="button"
                onClick={() => setHardware(val)}
                className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                  hardware === val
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
            3. What matters most to you?
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {(
              [
                ['speed', 'Fast & Snappy', 'Instant replies for quick daily tasks'],
                ['balanced', 'Balanced Sweet Spot', 'Best mix of speed and smarts'],
                ['accuracy', 'Deepest Accuracy', 'Willing to wait a few extra seconds'],
              ] as const
            ).map(([val, title, sub]) => (
              <button
                key={val}
                type="button"
                onClick={() => setPriority(val)}
                className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                  priority === val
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
      </section>

      {/* Instant Live Recommendation Card */}
      <section className="mt-8 rounded-3xl border-2 border-emerald-500/45 bg-gradient-to-b from-emerald-500/12 via-slate-900/90 to-slate-950/95 p-7 sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1 font-mono text-xs font-semibold text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            YOUR RECOMMENDED OPEN-WEIGHT MATCH
          </div>
          <span className="rounded-lg bg-amber-400/15 px-3 py-1 font-mono text-xs font-bold text-amber-300">
            MODEL LICENSE COST: $0 (FREE)
          </span>
        </div>

        <h2 className="mt-4 font-display text-2xl font-bold text-white sm:text-3xl">
          {rec.primary}
        </h2>
        <p className="mt-2.5 text-base leading-relaxed text-slate-200">{rec.why}</p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="font-mono text-[11px] uppercase text-slate-400">RUNNER-UP PICK</div>
            <div className="mt-1 text-sm font-semibold text-white">{rec.runnerUp}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="font-mono text-[11px] uppercase text-slate-400">FRIENDLY APP TO RUN IT</div>
            <div className="mt-1 text-sm font-semibold text-emerald-300">{rec.app}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="font-mono text-[11px] uppercase text-slate-400">HARDWARE FIT</div>
            <div className="mt-1 text-sm font-semibold text-amber-300">{rec.serverMatch}</div>
            <div className="mt-0.5 text-xs text-slate-400">Target: {rec.vramNeeded}</div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <a
            href="/download-llms"
            onClick={(e) => {
              e.preventDefault();
              navigate('/download-llms');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Download This LLM ($0)
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
          >
            Size My Full Setup (2-Min Finder)
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/servers"
            onClick={(e) => {
              e.preventDefault();
              navigate('/servers');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-white hover:border-emerald-400"
          >
            <Server className="h-4 w-4 text-emerald-400" />
            Compare Server Sizes
          </a>
          <a
            href="/leasing"
            onClick={(e) => {
              e.preventDefault();
              navigate('/leasing');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-white hover:border-sky-400"
          >
            <CalendarClock className="h-4 w-4 text-sky-300" />
            About Leasing (Planned)
          </a>
        </div>
      </section>

      {/* Plain-English Model Cheat Sheet */}
      <section className="mt-14">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
          <Cpu className="h-4 w-4" />
          At-a-Glance Reference
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
          How the Top Free Open-Weight Models Differ (Including Amazon Ergo)
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          Every model below is free to download and run on your own hardware—the real difference is
          what each model is built for and how much GPU memory it needs.
        </p>
        <div className="mt-5 space-y-3">
          {CHEAT_SHEET.map((item) => (
            <div
              key={item.name}
              className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg font-semibold text-white">{item.name}</h3>
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
                    {item.style}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{item.bestAt}</p>
              </div>
              <div className="shrink-0 rounded-lg border border-slate-800 bg-slate-950/70 px-3.5 py-2 font-mono text-xs text-emerald-300">
                {item.sizes}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigate('/guide');
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-amber-300 hover:text-amber-200"
          >
            <BookOpen className="h-4 w-4" />
            New to all of this? Read The Sovereign Machine (Free E-Book) →
          </a>
        </div>
      </section>
    </div>
  );
};
