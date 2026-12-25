import React from 'react';
import {
  Cpu,
  BookOpen,
  ArrowRight,
  MessageSquare,
  FolderSearch,
  Mic,
  Image,
  CheckCircle2,
  DollarSign,
} from 'lucide-react';
import { RoutePath } from '../config';

interface ModelsPageProps {
  navigate: (to: RoutePath) => void;
}

export const ModelsPage: React.FC<ModelsPageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="border-b border-slate-800 pb-8">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
          <Cpu className="h-4 w-4" />
          Short Synopsis · Open-Weight Models &amp; Software
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          What Are Open-Weight AI Models?
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
          A quick, plain-English overview of what open-weight models are, how they compare to cloud
          AI subscriptions, what they cost (spoiler: <strong className="text-white">$0</strong>),
          and the main types of software you can run. For the full walkthrough, read our{' '}
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigate('/guide');
            }}
            className="text-amber-300 underline underline-offset-4 hover:text-amber-200"
          >
            Free Plain-English Beginner&apos;s Guide
          </a>
          .
        </p>
      </div>

      {/* Same vs Different + Cost */}
      <section className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            How They&apos;re Similar &amp; Different
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            Cloud AI vs. Open-Weight AI
          </h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">How they&apos;re the same:</strong> Both answer
              questions, write emails and proposals, summarize long PDFs, help with bookkeeping, and
              transcribe voice notes in plain English.
            </li>
            <li>
              <strong className="text-white">How they&apos;re different:</strong> Cloud AI lives on
              Big Tech&apos;s servers and requires a monthly per-person subscription. Open-weight AI
              is downloaded onto <em>your</em> computer—so your files stay private in your building
              and work even if the internet drops.
            </li>
          </ul>
        </div>

        <div className="glass-panel rounded-2xl border-amber-400/30 p-6">
          <div className="flex items-center gap-2 text-xs font-mono uppercase text-amber-300">
            <DollarSign className="h-4 w-4" />
            What Do the Models Cost?
          </div>
          <h2 className="mt-2 font-display text-xl font-bold text-white">
            The Models Are Free ($0)
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            We do <strong className="text-white">not</strong> sell open-weight models, and you never
            pay per-word or per-seat licensing fees to use them. Top open-weight models are released
            publicly so anyone can download and run them locally.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Your only cost is the <strong className="text-white">hardware</strong> to run them (a
            computer you already own, a custom-built machine, or a monthly lease) plus ordinary
            electricity.
          </p>
        </div>
      </section>

      {/* 4 Main Types of Open-Weight Software */}
      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-white">
          The 4 Main Types of Local AI Software
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <MessageSquare className="h-5 w-5" />
              <h3 className="font-display text-lg font-semibold text-white">
                1. Everyday Assistants (LLMs)
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Examples: <strong className="text-white">Llama, Qwen, Mistral, DeepSeek, Amazon Ergo</strong>.
              Handle writing, summarizing, customer replies, coding, and autonomous agentic work.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2.5 text-amber-300">
              <FolderSearch className="h-5 w-5" />
              <h3 className="font-display text-lg font-semibold text-white">
                2. Chat Apps &amp; File Search
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Examples: <strong className="text-white">Ollama, Open WebUI, AnythingLLM, LM Studio</strong>. The
              friendly screen you type into—lets you upload your own manuals, receipts, and PDFs and
              search them privately.
            </p>
            <div className="mt-3">
              <a
                href="/choose-chat-app"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/choose-chat-app');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
              >
                Find the best Chat App &amp; File Search for me
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2.5 text-sky-300">
              <Mic className="h-5 w-5" />
              <h3 className="font-display text-lg font-semibold text-white">
                3. Voice &amp; Call Transcription
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Examples: <strong className="text-white">Faster-Whisper, Fish Speech, Kokoro</strong>.
              Turn phone calls and voice memos into written notes—or generate natural spoken voice
              completely offline.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2.5 text-emerald-400">
              <Image className="h-5 w-5" />
              <h3 className="font-display text-lg font-semibold text-white">
                4. Images &amp; Short Video Drafts
              </h3>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Examples: <strong className="text-white">Flux, Wan, LTX-Video</strong>. Create flyer
              graphics, product visuals, and short video prototypes locally without burning cloud
              credits.
            </p>
          </div>
        </div>
      </section>

      {/* Defer to Beginner's Guide CTA */}
      <section className="mt-12 glass-panel rounded-2xl border-amber-400/35 p-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="font-display text-xl font-bold text-white">
            Want the Full Plain-English Walkthrough?
          </h3>
          <p className="mt-1 text-sm text-slate-300">
            Our free printable Beginner&apos;s Guide covers everything in plain English—including a
            10-word glossary you can print or share.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href="/download-llms"
            onClick={(e) => {
              e.preventDefault();
              navigate('/download-llms');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-400"
          >
            Download LLMs
            <ArrowRight className="h-4 w-4" />
          </a>
          <a
            href="/choose-llm"
            onClick={(e) => {
              e.preventDefault();
              navigate('/choose-llm');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20"
          >
            Help Me Choose My LLM
          </a>
          <a
            href="/guide"
            onClick={(e) => {
              e.preventDefault();
              navigate('/guide');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            <BookOpen className="h-4 w-4" />
            Read Free E-Book (PDF)
          </a>
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-4 py-3 text-sm font-semibold text-white hover:border-emerald-400"
          >
            Hardware Finder
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </section>
    </div>
  );
};
