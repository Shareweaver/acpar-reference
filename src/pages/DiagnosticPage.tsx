import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Wrench,
  Server,
  CalendarClock,
  Copy,
  Check,
  Mail,
  RotateCcw,
  Send,
} from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';
import { SharePartnerButton } from '../components/SharePartnerButton';

interface DiagnosticPageProps {
  navigate: (to: RoutePath) => void;
}

type IndustryKey = 'agriculture' | 'retail' | 'creative' | 'regulated' | 'general';
type CompanySize = 'solo' | 'small' | 'mid' | 'large';
type ComplianceLevel = 'public' | 'private' | 'regulated';
type WorkflowGoal =
  | 'search'
  | 'automation'
  | 'coding'
  | 'support'
  | 'bookkeeping'
  | 'writing'
  | 'voice'
  | 'media'
  | 'other';

type InfraType = 'cloud' | 'hybrid' | 'onprem' | 'scratch';
type InternetReliability = 'fiber' | 'broadband' | 'rural';
type DataVolume = 'light' | 'moderate' | 'heavy';
type DataResidency = 'airgapped' | 'local-first' | 'flexible';

type SkillLevel = 'none' | 'general-it' | 'ml-devops';
type SpendingModel = 'starter-diy' | 'capex' | 'opex';
type Timeline = 'immediate' | 'quarter' | 'exploring';

type RouteOutcome = 'path-a' | 'path-b' | 'path-c';

interface DiagnosticState {
  industry: IndustryKey;
  industryFollowUp: string;
  companySize: CompanySize;
  compliance: ComplianceLevel;
  goal: WorkflowGoal;
  customGoal: string;
  infra: InfraType;
  internet: InternetReliability;
  dataVolume: DataVolume;
  residency: DataResidency;
  skill: SkillLevel;
  spending: SpendingModel;
  timeline: Timeline;
}

const INDUSTRY_FOLLOWUPS: Record<
  IndustryKey,
  { question: string; options: string[] }
> = {
  agriculture: {
    question:
      'Do your tractors, milking machines, or barn sensors communicate via local IoT / telemetry?',
    options: [
      'Yes — tractors, milking machines, or sensors share local IoT data',
      'Partially — some connected equipment, mostly manual logs',
      'No — primarily farm records, weather, and operations paperwork',
    ],
  },
  retail: {
    question:
      'For your retail or service operation (e.g., laundromat, shop), what is your biggest bottleneck?',
    options: [
      'Equipment monitoring, maintenance alerts, and shift scheduling',
      '24/7 customer inquiries, bookings, and local FAQ triage',
      'Inventory, supplier invoices, and bookkeeping automation',
    ],
  },
  creative: {
    question:
      'What local creative or music workflows do you want to keep private and off third-party clouds?',
    options: [
      'Local audio generation, stem separation, and studio tooling',
      'Catalog rights, lyrics, licensing contracts, and archive search',
      'Visual assets, video editing assistance, and release planning',
    ],
  },
  regulated: {
    question:
      'What type of regulated or privileged records must stay strictly inside your facility?',
    options: [
      'Patient / healthcare records (HIPAA-sensitive)',
      'Legal privilege, client case files, and contract review',
      'Financial, tax, or proprietary compliance documentation',
    ],
  },
  general: {
    question: 'Which internal team capability do you want to bring in-house first?',
    options: [
      'Private document search and internal company knowledge base',
      'Local coding assistant and software automation without code leaks',
      'Customer support triage and automated operational workflows',
    ],
  },
};

const INITIAL_STATE: DiagnosticState = {
  industry: 'agriculture',
  industryFollowUp: INDUSTRY_FOLLOWUPS.agriculture.options[0],
  companySize: 'small',
  compliance: 'private',
  goal: 'automation',
  customGoal: '',
  infra: 'hybrid',
  internet: 'broadband',
  dataVolume: 'moderate',
  residency: 'local-first',
  skill: 'general-it',
  spending: 'capex',
  timeline: 'quarter',
};

function computeRoute(state: DiagnosticState): RouteOutcome {
  if (state.spending === 'opex') {
    return 'path-c';
  }
  if (
    state.spending === 'starter-diy' ||
    (state.skill === 'ml-devops' && state.infra === 'onprem')
  ) {
    return 'path-a';
  }
  if (state.skill === 'none' && state.dataVolume === 'heavy') {
    return 'path-c';
  }
  if (state.spending === 'capex') {
    return 'path-b';
  }
  return 'path-a';
}

function recommendedModelStack(state: DiagnosticState) {
  if (state.goal === 'coding') {
    return {
      models: 'Qwen2.5-Coder 32B / DeepSeek-Coder-V2 Lite (Quantized GGUF / vLLM)',
      vram: state.dataVolume === 'heavy' ? '48–96 GB VRAM' : '24 GB VRAM',
    };
  }
  if (state.goal === 'voice') {
    return {
      models: 'Faster-Whisper (STT) + Fish Speech / Kokoro-82M (TTS) + Qwen2.5 14B',
      vram: '16–24 GB VRAM (Real-Time Voice + Local LLM)',
    };
  }
  if (state.goal === 'media') {
    return {
      models: 'Qwen2.5-VL / Local Audio & Image Tools + Wan / LTX-Video Prototyping',
      vram: '24–48 GB VRAM (Dedicated Workstation GPU)',
    };
  }
  if (state.dataVolume === 'heavy' || state.companySize === 'mid' || state.companySize === 'large') {
    return {
      models: 'Llama 3.3 70B / Qwen2.5 72B Instruct + local RAG vector store',
      vram: '48–96 GB VRAM (Dual 24–48 GB GPUs or Unified Memory Server)',
    };
  }
  return {
    models: 'Llama 3.1 8B / Qwen2.5 14B–32B Instruct + Ollama / Open WebUI',
    vram: '16–24 GB VRAM (Single Workstation GPU or Compact AI Box)',
  };
}

export const DiagnosticPage: React.FC<DiagnosticPageProps> = ({ navigate }) => {
  const [stage, setStage] = useState<1 | 2 | 3 | 4>(1);
  const [form, setForm] = useState<DiagnosticState>(INITIAL_STATE);
  const [copied, setCopied] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [bestTime, setBestTime] = useState('Email Follow-Up (Recommended)');
  const [contactNotes, setContactNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<{ ok: boolean; text: string } | null>(null);

  const outcome = useMemo(() => computeRoute(form), [form]);
  const stack = useMemo(() => recommendedModelStack(form), [form]);

  const handleIndustryChange = (industry: IndustryKey) => {
    setForm((prev) => ({
      ...prev,
      industry,
      industryFollowUp: INDUSTRY_FOLLOWUPS[industry].options[0],
    }));
  };

  const summaryText = useMemo(() => {
    const pathLabels: Record<RouteOutcome, string> = {
      'path-a': 'Path A — DIY Guide ($0 / Self-Serve)',
      'path-b': 'Path B — Own Your Machine (custom builds planned, not available yet)',
      'path-c': 'Path C — Hardware Leasing (planned, not available yet)',
    };
    return [
      'openweightsource.com — Sovereign AI Diagnostic Summary',
      `Recommended Path: ${pathLabels[outcome]}`,
      '---',
      `Industry: ${form.industry}`,
      `Industry Specifics: ${form.industryFollowUp}`,
      `Company Size: ${form.companySize}`,
      `Compliance Sensitivity: ${form.compliance}`,
      `Primary Workflow Goal: ${
        form.goal === 'other'
          ? `Other — ${form.customGoal.trim() || '(Not specified)'}`
          : form.goal
      }`,
      `Existing Infrastructure: ${form.infra}`,
      `Internet Reliability: ${form.internet}`,
      `Data Volume: ${form.dataVolume}`,
      `Data Residency: ${form.residency}`,
      `Internal IT / DevOps Skill: ${form.skill}`,
      `Preferred Spending Model: ${form.spending}`,
      `Target Timeline: ${form.timeline}`,
      `Suggested Model Tier: ${stack.models}`,
      `Suggested VRAM Target: ${stack.vram}`,
    ].join('\n');
  }, [form, outcome, stack]);

  const mailtoHref = useMemo(() => {
    const subjectMap: Record<RouteOutcome, string> = {
      'path-a': 'DIY Open-Weight Setup Inquiry — openweightsource.com',
      'path-b': 'Custom AI Hardware Question — openweightsource.com',
      'path-c': 'AI Hardware Leasing Question — openweightsource.com',
    };
    return `mailto:${CORPORATE_INFO.briefEmail}?subject=${encodeURIComponent(
      subjectMap[outcome]
    )}&body=${encodeURIComponent(summaryText)}`;
  }, [outcome, summaryText]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  const resetDiagnostic = () => {
    setForm(INITIAL_STATE);
    setSubmitState(null);
    setStage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || (!contactEmail.trim() && !contactPhone.trim())) {
      setSubmitState({
        ok: false,
        text: 'Please enter your name and either an email address or phone number.',
      });
      return;
    }

    setSubmitting(true);
    setSubmitState(null);
    try {
      const res = await fetch('/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contactName.trim(),
          email: contactEmail.trim(),
          phone: contactPhone.trim(),
          bestTime,
          notes: contactNotes.trim(),
          recommendedPath: outcome,
          summaryText,
          profile: form,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: number; message?: string; error?: string };
      if (!res.ok || !data.ok) {
        setSubmitState({
          ok: false,
          text:
            data.error ||
            `Could not submit right now. Please email ${CORPORATE_INFO.briefEmail} or call ${CORPORATE_INFO.phoneDisplay}.`,
        });
      } else {
        setSubmitState({
          ok: true,
          text: `Brief #${data.id ?? ''} received! ShareWeaver LLC will follow up during business hours (${CORPORATE_INFO.hours}).`,
        });
      }
    } catch {
      setSubmitState({
        ok: false,
        text: `Network issue submitting form. You can email ${CORPORATE_INFO.briefEmail} directly or call ${CORPORATE_INFO.phoneDisplay}.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div>
        <span className="font-mono text-xs uppercase tracking-widest text-amber-300">
          Non-Technical Path // 3-Stage Diagnostic
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white">
          Beginner AI Hardware &amp; Software Diagnostic
        </h1>
        <p className="mt-3 text-base text-slate-300">
          Answer three quick stages about your business, infrastructure, and budget. Everything runs
          locally in your browser—no tracking, no data sales—and routes you to the right sovereign
          deployment path.
        </p>
      </div>

      {/* Stepper */}
      <div className="mt-8 grid grid-cols-4 gap-2 sm:gap-3">
        {[
          { num: 1, label: 'Business Profile' },
          { num: 2, label: 'Tech Stack' },
          { num: 3, label: 'Capacity & Budget' },
          { num: 4, label: 'Your Path' },
        ].map((step) => {
          const isActive = stage === step.num;
          const isComplete = stage > step.num;
          return (
            <div
              key={step.num}
              className={`rounded-xl border px-3 py-2.5 text-xs transition ${
                isActive
                  ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                  : isComplete
                  ? 'border-emerald-500/30 bg-slate-900/70 text-emerald-300'
                  : 'border-slate-800 bg-slate-900/40 text-slate-500'
              }`}
            >
              <div className="font-mono text-[11px]">STAGE 0{step.num}</div>
              <div className="mt-0.5 font-semibold truncate">{step.label}</div>
            </div>
          );
        })}
      </div>

      {/* Stage 1 */}
      {stage === 1 && (
        <section className="mt-8 glass-panel rounded-2xl p-6 sm:p-8 space-y-7">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Stage 1: Business &amp; AI Readiness Profile
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Follow-up questions adapt automatically to your industry.
            </p>
          </div>

          {/* Industry */}
          <div>
            <label className="block text-sm font-semibold text-slate-200">
              1. What best describes your business or operation?
            </label>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(
                [
                  ['agriculture', 'Agriculture / Farm & IoT Equipment'],
                  ['retail', 'Retail / Local Service (e.g., Laundromat, Shop)'],
                  ['creative', 'Creative Studio / Music Creator'],
                  ['regulated', 'Healthcare / Legal / Regulated Practice'],
                  ['general', 'Software / Agency / General Business'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleIndustryChange(key)}
                  className={`rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer ${
                    form.industry === key
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Conditional Follow-up */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-5">
            <div className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
              Conditional Follow-Up ({form.industry})
            </div>
            <label className="mt-1.5 block text-sm font-semibold text-white">
              {INDUSTRY_FOLLOWUPS[form.industry].question}
            </label>
            <div className="mt-3 space-y-2">
              {INDUSTRY_FOLLOWUPS[form.industry].options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, industryFollowUp: opt }))}
                  className={`w-full rounded-lg border px-4 py-2.5 text-left text-sm transition cursor-pointer ${
                    form.industryFollowUp === opt
                      ? 'border-amber-400 bg-amber-400/15 text-white'
                      : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          {/* Company Size & Compliance */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-200">
                2. Company / Team Size
              </label>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {(
                  [
                    ['solo', 'Solo (1–5)'],
                    ['small', 'Small (6–25)'],
                    ['mid', 'Mid-Size (26–100)'],
                    ['large', 'Larger (100+)'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, companySize: val }))}
                    className={`rounded-lg border px-3 py-2.5 text-xs font-medium transition cursor-pointer ${
                      form.companySize === val
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-200">
                3. Compliance &amp; Data Sensitivity
              </label>
              <div className="mt-2.5 space-y-2">
                {(
                  [
                    ['public', 'Public / Low Sensitivity'],
                    ['private', 'Private / Proprietary Business Data'],
                    ['regulated', 'Regulated (HIPAA, Legal, Financial)'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, compliance: val }))}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                      form.compliance === val
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Workflow Goal */}
          <div>
            <label className="block text-sm font-semibold text-slate-200">
              4. Primary Workflow Goal
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(
                [
                  ['search', 'Searching My Own Files, Manuals & Records'],
                  ['automation', 'Daily Operations, Scheduling & Equipment Alerts'],
                  ['coding', 'Coding & Technical Software Assistance'],
                  ['support', 'Answering Customer Questions & Inquiries'],
                  ['bookkeeping', 'Invoicing, Receipts & Bookkeeping Help'],
                  ['writing', 'Writing Emails, Letters, Proposals & Flyers'],
                  ['voice', 'Phone Call Summaries, Voicemail & Dictation'],
                  ['media', 'Organizing Photos, Audio, Music & Video'],
                  ['other', 'Other — Write Your Own Goal Below'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, goal: val }))}
                  className={`rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer ${
                    val === 'other' ? 'sm:col-span-2' : ''
                  } ${
                    form.goal === val
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {form.goal === 'other' && (
              <div className="mt-3">
                <label htmlFor="custom-goal" className="sr-only">
                  Describe your primary workflow goal
                </label>
                <input
                  id="custom-goal"
                  type="text"
                  value={form.customGoal}
                  onChange={(e) => setForm((p) => ({ ...p, customGoal: e.target.value }))}
                  placeholder="Describe what you want AI to help you with (e.g., farm feed logs, estate paperwork, shop inventory)..."
                  className="w-full rounded-xl border border-emerald-500/50 bg-slate-950/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStage(2)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
            >
              Continue to Stage 2
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Stage 2 */}
      {stage === 2 && (
        <section className="mt-8 glass-panel rounded-2xl p-6 sm:p-8 space-y-7">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Stage 2: Current Operational Tech Stack
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Tell us how your systems run today and whether sensitive data must stay on-premises.
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-200">
              1. Existing Infrastructure
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {(
                [
                  ['cloud', 'Cloud-Only SaaS (Google Workspace, M365, etc.)'],
                  ['hybrid', 'Hybrid (Cloud tools + local PCs/workstations)'],
                  ['onprem', 'On-Premises Servers or GPU Workstations'],
                  ['scratch', 'Starting from Scratch (No dedicated server yet)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, infra: val }))}
                  className={`rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer ${
                    form.infra === val
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-slate-200">
                2. Internet Reliability
              </label>
              <div className="mt-2.5 space-y-2">
                {(
                  [
                    ['fiber', 'Fiber / High-Speed Reliable'],
                    ['broadband', 'Standard Business Broadband'],
                    ['rural', 'Rural / Intermittent — Offline-First Needed'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, internet: val }))}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition cursor-pointer ${
                      form.internet === val
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-200">
                3. Data Volume &amp; Workload
              </label>
              <div className="mt-2.5 space-y-2">
                {(
                  [
                    ['light', 'Light (Occasional prompts & everyday documents)'],
                    ['moderate', 'Moderate (Multi-user daily workflows)'],
                    ['heavy', 'Heavy (Continuous automation, IoT, audio/media)'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, dataVolume: val }))}
                    className={`w-full rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition cursor-pointer ${
                      form.dataVolume === val
                        ? 'border-emerald-400 bg-emerald-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-200">
              4. Must sensitive data stay strictly in-house?
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ['airgapped', 'Yes, In-House Only'],
                  ['local-first', 'Prefer Local with Controlled Access'],
                  ['flexible', 'Flexible / Open to Hybrid'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, residency: val }))}
                  className={`rounded-xl border px-3.5 py-3 text-left text-xs font-medium transition cursor-pointer ${
                    form.residency === val
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStage(1)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setStage(3)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 cursor-pointer"
            >
              Continue to Stage 3
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Stage 3 */}
      {stage === 3 && (
        <section className="mt-8 glass-panel rounded-2xl p-6 sm:p-8 space-y-7">
          <div>
            <h2 className="font-display text-2xl font-semibold text-white">
              Stage 3: Technical Capacity &amp; Budget
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Final step—match your internal skill level and preferred spending model.
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-200">
              1. Internal IT / DevOps Skill Level
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ['none', 'None', 'Need turnkey guidance & plain-English setup'],
                  ['general-it', 'General IT', 'Comfortable plugging in & managing office hardware'],
                  ['ml-devops', 'ML / DevOps', 'Can self-configure Linux, GPUs, and open-weight stacks'],
                ] as const
              ).map(([val, title, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, skill: val }))}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                    form.skill === val
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="mt-1 text-xs text-slate-400">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-200">
              2. Preferred Spending Model
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ['starter-diy', 'Starter / DIY ($0 Guide)', 'Use existing GPU workstation or self-source parts'],
                  ['capex', 'Upfront Ownership (CapEx)', 'Own the machine outright'],
                  ['opex', 'Predictable Monthly (OpEx)', 'Lease a machine (planned, not available from us yet)'],
                ] as const
              ).map(([val, title, desc]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, spending: val }))}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                    form.spending === val
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="mt-1 text-xs text-slate-400">{desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-200">
              3. Target Deployment Timeline
            </label>
            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {(
                [
                  ['immediate', 'Immediate (Within 30 Days)'],
                  ['quarter', '1–3 Months'],
                  ['exploring', 'Exploring (3+ Months)'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, timeline: val }))}
                  className={`rounded-xl border px-4 py-3 text-left text-sm transition cursor-pointer ${
                    form.timeline === val
                      ? 'border-emerald-400 bg-emerald-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStage(2)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setStage(4)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 cursor-pointer"
            >
              View Recommended Path
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Stage 4: Outcome */}
      {stage === 4 && (
        <section className="mt-8 space-y-6">
          <div className="glass-panel rounded-2xl border-emerald-500/35 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1 font-mono text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                DIAGNOSTIC MATCH READY
              </div>
              <button
                type="button"
                onClick={resetDiagnostic}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retake Diagnostic
              </button>
            </div>

            {(form.compliance === 'regulated' || form.industry === 'regulated') && (
              <p className="mt-5 rounded-xl border border-amber-400/50 bg-amber-400/10 p-4 text-sm leading-relaxed text-amber-100">
                <strong className="text-white">You chose regulated records.</strong> The path below is about
                machine size, not legal compliance. Our security tool, ACPAR, is not ready to protect patient,
                payment, or legal case records. Ask a security or compliance expert before you use any of this
                with them.
              </p>
            )}

            {outcome === 'path-a' && (
              <div className="mt-5">
                <div className="flex items-center gap-3">
                  <Wrench className="h-7 w-7 text-emerald-400" />
                  <h2 className="font-display text-3xl font-bold text-white">
                    Path A — DIY Guide ($0 / Self-Serve)
                  </h2>
                </div>
                <p className="mt-3 text-base text-slate-300">
                  Best fit for teams with technical capability, existing compatible GPU workstations,
                  or a starter budget. You can deploy sovereign open-weight intelligence immediately
                  with zero licensing fees.
                </p>
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="font-mono text-xs text-emerald-400">RECOMMENDED OPEN-WEIGHT STACK</div>
                    <p className="mt-2 text-sm text-white">{stack.models}</p>
                    <p className="mt-1 text-xs text-slate-400">Target VRAM: {stack.vram}</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="font-mono text-xs text-emerald-400">QUICK-START CHECKLIST</div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      <li>1. Install Ubuntu LTS or Docker + NVIDIA Container Toolkit</li>
                      <li>2. Deploy Ollama or vLLM + Open WebUI locally</li>
                      <li>3. Keep air-gapped (zero ACPAR registration needed) or prepare did:acpar for public agents</li>
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {outcome === 'path-b' && (
              <div className="mt-5">
                <div className="flex items-center gap-3">
                  <Server className="h-7 w-7 text-amber-300" />
                  <h2 className="font-display text-3xl font-bold text-white">
                    Path B — Own Your Machine (Builds Planned)
                  </h2>
                </div>
                <p className="mt-3 text-base text-slate-300">
                  Best fit for businesses that want to own their hardware outright.{' '}
                  <strong className="text-white">
                    Custom builds are planned, but we do not offer them yet.
                  </strong>{' '}
                  For now, use the size below as a shopping guide, or try a smaller model on a
                  computer you already own.
                </p>
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="font-mono text-xs text-amber-300">SIZED FOR YOUR PROFILE</div>
                    <p className="mt-2 text-sm text-white">{stack.models}</p>
                    <p className="mt-1 text-xs text-slate-400">Target VRAM: {stack.vram}</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="font-mono text-xs text-amber-300">WHAT YOU CAN DO TODAY</div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      <li>• Compare server sizes and estimated costs</li>
                      <li>• Follow our free guides to choose models and apps</li>
                      <li>• Buy from any store you like and own it outright</li>
                    </ul>
                  </div>
                </div>
                <div className="mt-4">
                  <a
                    href="/servers"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/servers');
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 hover:text-amber-200"
                  >
                    Compare Beginner, Intermediate, Expert &amp; Enterprise AI Server Tiers
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            )}

            {outcome === 'path-c' && (
              <div className="mt-5">
                <div className="flex items-center gap-3">
                  <CalendarClock className="h-7 w-7 text-sky-300" />
                  <h2 className="font-display text-3xl font-bold text-white">
                    Path C — Hardware Leasing (Planned)
                  </h2>
                </div>
                <p className="mt-3 text-base text-slate-300">
                  Best fit for operators who prefer a monthly payment over an upfront cost.{' '}
                  <strong className="text-white">
                    Leasing is planned, but we do not have a leasing partner yet.
                  </strong>{' '}
                  For now, you can start free on a computer you already own.
                </p>
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="font-mono text-xs text-sky-300">CAPACITY TARGET</div>
                    <p className="mt-2 text-sm text-white">{stack.models}</p>
                    <p className="mt-1 text-xs text-slate-400">Target VRAM: {stack.vram}</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                    <div className="font-mono text-xs text-sky-300">WHAT YOU CAN DO TODAY</div>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      <li>• Try a smaller free model on a computer you already own</li>
                      <li>• Read how leasing usually compares with buying</li>
                      <li>• Send us a question using the form below</li>
                    </ul>
                  </div>
                </div>
                <div className="mt-4">
                  <a
                    href="/leasing"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate('/leasing');
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-300 hover:text-sky-200"
                  >
                    Read How Leasing Usually Works
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </div>
            )}

            {/* In-Page Brief Submission Form (Works for Gmail/Yahoo/AOL Webmail Users) */}
            <form
              onSubmit={handleSubmitBrief}
              className="mt-7 rounded-2xl border border-emerald-500/30 bg-slate-950/70 p-5 sm:p-6 space-y-4"
            >
              <div>
                <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                  Direct Submission · No Email App Required
                </div>
                <h3 className="mt-1 font-display text-xl font-semibold text-white">
                  Send Your Brief Directly to {CORPORATE_INFO.entity}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Your diagnostic summary below is attached automatically. Zero-sale, zero-rental,
                  zero-brokerage data policy.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="brief-name" className="block text-xs font-semibold text-slate-300">
                    Your Name *
                  </label>
                  <input
                    id="brief-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Jane Smith"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="brief-phone" className="block text-xs font-semibold text-slate-300">
                    Phone Number (or Email below)
                  </label>
                  <input
                    id="brief-phone"
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="(555) 123-4567"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="brief-email" className="block text-xs font-semibold text-slate-300">
                    Email Address
                  </label>
                  <input
                    id="brief-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="you@yourbusiness.com"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="brief-time" className="block text-xs font-semibold text-slate-300">
                    Best Time to Reach You
                  </label>
                  <select
                    id="brief-time"
                    value={bestTime}
                    onChange={(e) => setBestTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
                  >
                    <option>Email Follow-Up (Recommended)</option>
                    <option>Morning (9 AM – 12 PM CT)</option>
                    <option>Afternoon (12 PM – 5 PM CT)</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="brief-notes" className="block text-xs font-semibold text-slate-300">
                  Anything else we should know? (Optional)
                </label>
                <textarea
                  id="brief-notes"
                  rows={2}
                  value={contactNotes}
                  onChange={(e) => setContactNotes(e.target.value)}
                  placeholder="Questions, rough budget, or specific software you use today..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              {submitState && (
                <div
                  className={`rounded-xl border px-4 py-3 text-sm ${
                    submitState.ok
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  {submitState.text}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'Sending Brief...' : 'Submit Brief & Request Follow-Up'}
                </button>
              </div>
            </form>

            {/* Alternate Action Buttons */}
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-6">
              <a
                href={mailtoHref}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50"
              >
                <Mail className="h-4 w-4 text-emerald-400" />
                Open Email App ({CORPORATE_INFO.briefEmail})
              </a>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/50 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" />
                    Summary Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Diagnostic Summary
                  </>
                )}
              </button>
              <SharePartnerButton
                pageTitle="Our Private AI Hardware Diagnostic — openweightsource.com"
                pagePath="/diagnostic"
                className="px-4 py-2.5 text-xs"
              />
            </div>
          </div>

          {/* Raw Diagnostic Brief */}
          <div className="rounded-2xl border border-slate-800 bg-[#05080d] p-5">
            <div className="flex items-center gap-2 font-mono text-xs text-slate-400">
              <Cpu className="h-4 w-4 text-emerald-400" />
              Your Diagnostic Profile (Stored Locally in Browser Only)
            </div>
            <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-300">
              {summaryText}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
};
