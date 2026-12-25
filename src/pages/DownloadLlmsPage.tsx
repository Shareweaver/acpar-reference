import React, { useState } from 'react';
import {
  Download,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  FolderSearch,
  Server,
  Mic,
  Cpu,
  Terminal,
} from 'lucide-react';
import { RoutePath } from '../config';

interface DownloadLlmsPageProps {
  navigate: (to: RoutePath) => void;
}

const LOCAL_APPS = [
  {
    name: 'Ollama',
    level: 'Easy · Mac / Windows / Linux',
    desc: 'The most popular local AI runner. Install once and pull any open-weight model with one command.',
    url: 'https://ollama.com/download',
    cta: 'Download Ollama',
  },
  {
    name: 'LM Studio',
    level: 'Beginner · Double-Click App',
    desc: 'Zero command line. Double-click installer with a built-in search bar to download and chat with free models offline.',
    url: 'https://lmstudio.ai/',
    cta: 'Download LM Studio',
  },
  {
    name: 'AnythingLLM',
    level: 'Beginner–Pro · Private PDF Workspaces',
    desc: 'Drag and drop PDFs, manuals, and receipts into separate private folders on Windows, Mac, or Docker.',
    url: 'https://anythingllm.com/',
    cta: 'Download AnythingLLM',
  },
  {
    name: 'Open WebUI',
    level: 'Small Teams · Browser Portal',
    desc: 'Clean ChatGPT-style web interface for your office network with user logins, voice, and document search.',
    url: 'https://github.com/open-webui/open-webui',
    cta: 'Open WebUI on GitHub',
  },
  {
    name: 'vLLM',
    level: 'Expert / Enterprise · High-Speed Server',
    desc: 'Production-grade inference engine for multi-GPU servers, apps, and high-concurrency office deployments.',
    url: 'https://github.com/vllm-project/vllm',
    cta: 'vLLM on GitHub',
  },
];

const LLM_DOWNLOADS = [
  {
    name: 'Meta Llama (Llama 3.1 & Llama 3.3)',
    tag: 'Best All-Around Everyday Assistant',
    vram: '8–48 GB VRAM',
    desc: 'Great for plain-English writing, customer replies, summaries, and general office Q&A.',
    links: [
      { label: 'Ollama: Llama 3.1 (8B)', url: 'https://ollama.com/library/llama3.1' },
      { label: 'Ollama: Llama 3.3 (70B)', url: 'https://ollama.com/library/llama3.3' },
      { label: 'Hugging Face (Official)', url: 'https://huggingface.co/meta-llama' },
    ],
    cmd: 'ollama run llama3.1',
  },
  {
    name: 'Qwen 2.5 & Qwen 2.5 Coder',
    tag: 'Best for Business Files, Data & Coding',
    vram: '8–48 GB VRAM',
    desc: 'Top pick for structured business records, private file search (RAG), spreadsheets, and software coding.',
    links: [
      { label: 'Ollama: Qwen 2.5', url: 'https://ollama.com/library/qwen2.5' },
      { label: 'Ollama: Qwen 2.5 Coder', url: 'https://ollama.com/library/qwen2.5-coder' },
      { label: 'Hugging Face (Official)', url: 'https://huggingface.co/Qwen' },
    ],
    cmd: 'ollama run qwen2.5:14b',
  },
  {
    name: 'DeepSeek-R1 (Reasoning Distills)',
    tag: 'Best for Deep Thinking & Contracts',
    vram: '16–48 GB VRAM',
    desc: 'Reasons step-by-step through complex business logic, math, and contract review.',
    links: [
      { label: 'Ollama: DeepSeek-R1', url: 'https://ollama.com/library/deepseek-r1' },
      { label: 'Hugging Face (Official)', url: 'https://huggingface.co/deepseek-ai' },
    ],
    cmd: 'ollama run deepseek-r1:14b',
  },
  {
    name: 'Mistral AI (Mistral / Nemo / Small)',
    tag: 'Fast & Compact Everyday Models',
    vram: '8–24 GB VRAM',
    desc: 'Snappy, concise responses with low hardware overhead for quick office workflows.',
    links: [
      { label: 'Ollama: Mistral', url: 'https://ollama.com/library/mistral' },
      { label: 'Hugging Face (Official)', url: 'https://huggingface.co/mistralai' },
    ],
    cmd: 'ollama run mistral',
  },
  {
    name: 'Amazon Ergo (1.1T MoE · 55B Active)',
    tag: 'Enterprise Agentic & 1M Context Titan',
    vram: 'Enterprise Cluster (550+ GB MXFP4)',
    desc: 'Amazon Frontier Model Research’s open-weight MoE model with a 1-million-token context window built for autonomous coding & tool agents (vLLM / SGLang).',
    links: [
      { label: 'Hugging Face (Amazon)', url: 'https://huggingface.co/amazon' },
    ],
    cmd: null,
  },
  {
    name: 'Google Gemma 2',
    tag: 'Lightweight Laptop-Friendly Models',
    vram: '6–16 GB RAM/VRAM',
    desc: 'Compact, high-quality open-weight models that run smoothly on everyday laptops and starter boxes.',
    links: [
      { label: 'Ollama: Gemma 2', url: 'https://ollama.com/library/gemma2' },
      { label: 'Hugging Face (Official)', url: 'https://huggingface.co/google' },
    ],
    cmd: 'ollama run gemma2',
  },
];

const SPECIALIST_MODELS = [
  {
    name: 'Faster-Whisper (Speech-to-Text)',
    desc: 'Offline phone call, meeting, and voicemail transcription in real time.',
    url: 'https://github.com/SYSTRAN/faster-whisper',
  },
  {
    name: 'Fish Speech (Open-Weight Voice / TTS)',
    desc: 'Natural local text-to-speech and voice synthesis with $0 per-character fees.',
    url: 'https://github.com/fishaudio/fish-speech',
  },
  {
    name: 'Kokoro-82M (Ultra-Fast Local TTS)',
    desc: 'Lightweight, remarkably natural open-weight voice engine that runs even on modest hardware.',
    url: 'https://huggingface.co/hexgrad/Kokoro-82M',
  },
  {
    name: 'FLUX (Local Image Generation)',
    desc: 'Create flyers, graphics, and product visuals privately on your own GPU.',
    url: 'https://huggingface.co/black-forest-labs',
  },
  {
    name: 'Wan Video (Local Video Prototyping)',
    desc: 'Open-weight video generation for unlimited local B-roll and storyboarding drafts.',
    url: 'https://huggingface.co/Wan-AI',
  },
];

export const DownloadLlmsPage: React.FC<DownloadLlmsPageProps> = ({ navigate }) => {
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const copyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      setTimeout(() => setCopiedCmd(null), 2000);
    } catch {
      setCopiedCmd(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
          <Download className="h-4 w-4" />
          One-Stop Shop · Official Open-Weight Downloads
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Download Free Open-Weight LLMs &amp; Local AI Apps
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
          Every link below goes straight to the official open-weight hub (Hugging Face, Ollama, or
          GitHub). No middlemen, no subscription fees—download directly to your own machine.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/choose-llm"
            onClick={(e) => {
              e.preventDefault();
              navigate('/choose-llm');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Sparkles className="h-4 w-4" />
            Not Sure Which Model? Help Me Choose
          </a>
          <a
            href="/choose-chat-app"
            onClick={(e) => {
              e.preventDefault();
              navigate('/choose-chat-app');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-white hover:border-amber-400"
          >
            <FolderSearch className="h-4 w-4 text-amber-300" />
            Which Chat App Fits Me?
          </a>
        </div>
      </div>

      {/* Step 1: Local Apps */}
      <section className="mt-14">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
          <Terminal className="h-4 w-4" />
          Step 01 // Download Your Local App (Pick One)
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
          Apps That Run Open-Weight AI on Your Computer
        </h2>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {LOCAL_APPS.map((app) => (
            <div
              key={app.name}
              className="glass-panel flex flex-col justify-between rounded-2xl p-5"
            >
              <div>
                <div className="font-mono text-[11px] uppercase text-emerald-400">{app.level}</div>
                <h3 className="mt-1.5 font-display text-xl font-bold text-white">{app.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{app.desc}</p>
              </div>
              <div className="mt-5">
                <a
                  href={app.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                >
                  {app.cta}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Step 2: Open-Weight LLMs */}
      <section className="mt-16">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-emerald-400">
          <Cpu className="h-4 w-4" />
          Step 02 // Download Free Open-Weight LLMs ($0)
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
          Official Model Repositories &amp; Quick-Run Commands
        </h2>

        <div className="mt-5 space-y-4">
          {LLM_DOWNLOADS.map((model) => (
            <div key={model.name} className="glass-panel rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-xl font-bold text-white">{model.name}</h3>
                    <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-300">
                      {model.tag}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">{model.desc}</p>
                </div>
                <span className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 font-mono text-xs text-emerald-300">
                  {model.vram}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                <div className="flex flex-wrap gap-2">
                  {model.links.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-emerald-400 hover:text-emerald-300"
                    >
                      {link.label}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>

                {model.cmd && (
                  <button
                    type="button"
                    onClick={() => copyCommand(model.cmd!)}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#05080d] px-3 py-2 font-mono text-xs text-emerald-300 hover:border-emerald-500/50 cursor-pointer"
                  >
                    <span>{model.cmd}</span>
                    {copiedCmd === model.cmd ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Step 3: Voice, Audio & Creative */}
      <section className="mt-16">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-sky-300">
          <Mic className="h-4 w-4" />
          Step 03 // Specialist Voice, Transcription &amp; Media Models
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white">
          Offline Speech, Voice &amp; Visual Tools
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SPECIALIST_MODELS.map((item) => (
            <a
              key={item.name}
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-panel flex flex-col justify-between rounded-2xl p-5 transition hover:border-sky-400/60"
            >
              <div>
                <h3 className="font-display text-base font-bold text-white">{item.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.desc}</p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                Open Official Repository
                <ExternalLink className="h-3.5 w-3.5" />
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Want It Pre-Loaded CTA */}
      <section className="mt-16 rounded-3xl border border-amber-400/30 bg-amber-500/10 p-8 flex flex-col justify-between gap-5 md:flex-row md:items-center">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            Rather Skip the Setup &amp; Get a Pre-Loaded Machine?
          </h2>
          <p className="mt-1.5 text-sm text-slate-200">
            We can source, build, and pre-load your chosen open-weight models and chat app—ready to
            plug in (Path B purchase or Path C monthly lease).
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <a
            href="/servers"
            onClick={(e) => {
              e.preventDefault();
              navigate('/servers');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            <Server className="h-4 w-4" />
            Compare Custom Servers
          </a>
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-white hover:border-emerald-400"
          >
            2-Min Hardware Finder
          </a>
        </div>
      </section>
    </div>
  );
};
