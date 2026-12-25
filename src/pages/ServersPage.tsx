import React from 'react';
import {
  Server,
  Cpu,
  Layers,
  Building2,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { PlannedNotice } from '../components/PlannedNotice';
import { RoutePath } from '../config';

interface ServersPageProps {
  navigate: (to: RoutePath) => void;
}

interface ServerTier {
  id: string;
  badge: string;
  badgeClass: string;
  title: string;
  nickname: string;
  cost: string;
  vram: string;
  whoNeedsIt: string;
  parts: string[];
  canRun: string[];
  powerNote: string;
}

const TIERS: ServerTier[] = [
  {
    id: 'beginner',
    badge: 'TIER 01 · BEGINNER',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    title: 'Beginner AI Box',
    nickname: 'The Office Workhorse',
    cost: '$2,200 – $3,500',
    vram: '24 GB VRAM',
    whoNeedsIt:
      'Solo business owners, farms, laundromats, local shops, home offices, and small 1–5 person teams getting their feet wet with private AI.',
    parts: [
      'GPU: 1× 24 GB VRAM GPU (e.g., RTX 3090 / RTX 4090 or RTX 4000 Ada 20GB)',
      'CPU & RAM: 8–12 core CPU + 64 GB DDR4/DDR5 system memory',
      'Storage: 2 TB fast NVMe Gen4 SSD',
      'Chassis & Power: Quiet desktop tower, 850W+ 80+ Gold PSU + 1500VA Pure Sine Wave UPS',
    ],
    canRun: [
      'Fast 8B–32B open-weight LLMs (Qwen 2.5 14B/32B, Llama 3.1 8B, Mistral)',
      'Private file & manual search (RAG) across years of PDFs and receipts',
      'Offline voice transcription (Faster-Whisper) & natural voice (Fish Speech / Kokoro)',
      'Email drafting, bookkeeping prep, and daily business Q&A at $0/token',
    ],
    powerNote: 'Plugs into a standard 15A office/home wall outlet (~$25–$40/mo power).',
  },
  {
    id: 'intermediate',
    badge: 'TIER 02 · INTERMEDIATE',
    badgeClass: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
    title: 'Intermediate AI Server',
    nickname: 'The Multi-User Business Engine',
    cost: '$4,500 – $7,500',
    vram: '48 GB VRAM',
    whoNeedsIt:
      'Growing 5–25 person offices—medical, legal, and accounting practices, busy retail/service operations, creative studios, and multi-app founders.',
    parts: [
      'GPU: 48 GB total VRAM (2× 24 GB GPUs or 1× 48 GB workstation GPU)',
      'CPU & RAM: 16–24 core workstation CPU + 128 GB RAM (ECC recommended)',
      'Storage: 2× 4 TB NVMe SSD in mirrored RAID 1 (automatic drive redundancy)',
      'Chassis & Power: High-airflow quiet tower or 4U case, 1200W–1600W Platinum PSU + 2200VA UPS',
    ],
    canRun: [
      'Quantized 70B-class flagship models (Llama 3.3 70B, Qwen 2.5 72B)',
      '5–15 concurrent employees chatting and searching private documents at once',
      'Simultaneous LLM + voice/TTS + local image generation + internal app APIs',
      'Automated nightly document indexing and customer-triage workflows',
    ],
    powerNote: 'Standard 15A/20A office circuit; quiet enough for a back office or closet.',
  },
  {
    id: 'expert',
    badge: 'TIER 03 · EXPERT',
    badgeClass: 'border-sky-400/40 bg-sky-400/10 text-sky-300',
    title: 'Expert AI Server',
    nickname: 'The Sovereign Builder & Lab Node',
    cost: '$9,000 – $16,000',
    vram: '96 GB VRAM',
    whoNeedsIt:
      'Software teams, AI agencies, engineering firms, multi-site operators, and builders running autonomous agent fleets, heavy coding, or local media pipelines.',
    parts: [
      'Platform: AMD EPYC or Threadripper PRO (64–128 PCIe lanes + IPMI remote management)',
      'GPU: 96 GB VRAM (2× 48 GB RTX 6000 Ada / L40S, or 4× 24 GB GPUs)',
      'Memory: 192 GB – 256 GB ECC Registered DDR5 (expandable)',
      'Storage: 2× 4 TB Enterprise NVMe (ZFS Mirror) + dedicated 4 TB model scratch NVMe',
      'Trust & Power: Discrete TPM 2.0 + AMD SEV-SNP / HSM readiness (for planned did:acpar attestation) + 1600W+ Platinum PSU',
    ],
    canRun: [
      'High-speed 70B–120B+ open-weight models with large context windows',
      'Multiple specialized autonomous agent containers running in parallel',
      'Custom LoRA fine-tuning on proprietary company data & codebases',
      'Real-time voice pipelines + local video prototyping (Wan / LTX-Video) + Proxmox VLAN isolation',
    ],
    powerNote: 'Dedicated 20A circuit recommended; tower or 4U rackmount.',
  },
  {
    id: 'enterprise',
    badge: 'TIER 04 · ENTERPRISE',
    badgeClass: 'border-purple-400/40 bg-purple-400/10 text-purple-300',
    title: 'Enterprise AI Server',
    nickname: 'The Private Department Cluster',
    cost: '$25,000 – $65,000+ ',
    vram: '192 GB – 384 GB+ VRAM',
    whoNeedsIt:
      'Mid-to-large organizations (50–500+ staff), regional healthcare/legal networks, manufacturing & ag-tech groups replacing $5,000–$20,000+/mo in cloud AI bills.',
    parts: [
      'Platform: Dual-socket AMD EPYC 4U rackmount server with redundant hot-swap PSUs & 10GbE/25GbE',
      'GPU: 4× to 8× datacenter GPUs (L40S / RTX 6000 Ada / H100-class — 192 GB–384 GB+ VRAM)',
      'Memory: 512 GB – 1 TB+ ECC Registered DDR5',
      'Storage: 16 TB–32 TB+ Enterprise NVMe RAID array + automated encrypted 3-2-1 backup target',
      'Security: Dedicated HSM + TEE-capable hardware, zero-trust VLAN segmentation, rack UPS',
    ],
    canRun: [
      'Frontier-class 120B–400B+ open-weight models at full production throughput',
      '50–200+ concurrent employees across departments with sub-second latency',
      'Enterprise RAG across millions of regulated records + full custom model training',
      'Self-hosted ACPAR registry and Sentry gate for your own agents',
    ],
    powerNote: 'Server room / colocation rack (20A–30A / 240V) with active cooling.',
  },
];

export const ServersPage: React.FC<ServersPageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-amber-300">
          <Server className="h-4 w-4" />
          Path B · AI Server Guide · Custom Builds Planned
        </div>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          What Does a Private AI Server Actually Look Like?
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
          Whether you are a solo business owner buying your first quiet AI box or an enterprise
          replacing massive monthly cloud bills, here are the four real-world tiers—exact parts,
          ballpark costs, what each machine can run, and who needs it.
        </p>
      </div>

      <PlannedNotice title="Custom builds are planned, not available yet">
        We do not build or sell machines today, and we do not have a builder lined up. Use this page
        as a free shopping guide. The costs are estimates, so check current prices before you buy.
      </PlannedNotice>

      {/* Quick Comparison Table */}
      <section className="mt-10 overflow-x-auto rounded-2xl border border-slate-800">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/90 font-mono text-xs uppercase tracking-wider text-slate-300">
              <th className="px-4 py-3.5">Server Tier</th>
              <th className="px-4 py-3.5">GPU / VRAM</th>
              <th className="px-4 py-3.5">Est. Cost</th>
              <th className="px-4 py-3.5">Best For</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 bg-slate-950/60 text-slate-200">
            {TIERS.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3.5 font-semibold text-white">
                  {t.title}
                  <div className="text-xs font-normal text-slate-400">{t.nickname}</div>
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-emerald-300">{t.vram}</td>
                <td className="px-4 py-3.5 font-mono text-xs text-amber-300">{t.cost}</td>
                <td className="px-4 py-3.5 text-xs text-slate-300">{t.whoNeedsIt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Detailed 4-Tier Cards */}
      <section className="mt-12 space-y-8">
        {TIERS.map((tier, idx) => {
          const Icon = idx === 0 ? Cpu : idx === 1 ? Server : idx === 2 ? Layers : Building2;
          return (
            <article key={tier.id} className="glass-panel rounded-3xl p-7 sm:p-9">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6">
                <div>
                  <span
                    className={`inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs font-semibold ${tier.badgeClass}`}
                  >
                    {tier.badge}
                  </span>
                  <h2 className="mt-3 font-display text-2xl font-bold text-white sm:text-3xl">
                    {tier.title}{' '}
                    <span className="text-base font-normal text-slate-400">
                      — {tier.nickname}
                    </span>
                  </h2>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="font-mono text-xs text-slate-400">ESTIMATED BUILD</div>
                    <div className="font-display text-2xl font-bold text-amber-300">
                      {tier.cost}
                    </div>
                  </div>
                  <div className="hidden h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 text-emerald-400 sm:flex">
                    <Icon className="h-6 w-6" />
                  </div>
                </div>
              </div>

              <p className="mt-5 text-base leading-relaxed text-slate-200">
                <strong className="text-white">Who needs it:</strong> {tier.whoNeedsIt}
              </p>

              <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
                  <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                    Inside the Machine (Key Parts)
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {tier.parts.map((part) => (
                      <li key={part} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                        <span>{part}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
                  <div className="font-mono text-xs uppercase tracking-wider text-amber-300">
                    What It Can Run ($0 Model Licensing)
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-slate-300">
                    {tier.canRun.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
                <span>
                  <strong className="text-slate-200">Power &amp; Placement:</strong> {tier.powerNote}
                </span>
                <a
                  href="/diagnostic"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/diagnostic');
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:text-emerald-300"
                >
                  Check whether this size fits you
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            </article>
          );
        })}
      </section>

      {/* How custom builds are planned to work */}
      <section className="mt-14 rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-8 sm:p-10">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-emerald-300">
          <Wrench className="h-4 w-4" />
          Planned · Not Available Yet
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">
          How We Plan for Custom Builds to Work
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
            <div className="font-mono text-xs text-emerald-400">01 // SIZE IT RIGHT</div>
            <p className="mt-2 text-sm text-slate-300">
              Take our 2-Minute Hardware Finder so you never overpay for enterprise GPUs you
              don&apos;t need—or underbuy VRAM that bottlenecks your team.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
            <div className="font-mono text-xs text-amber-300">02 // SOURCE, BUILD &amp; TUNE</div>
            <p className="mt-2 text-sm text-slate-300">
              The plan: a builder orders the parts, tests the machine, and loads the free AI software.
              Any fee would be shown up front.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-5">
            <div className="font-mono text-xs text-sky-300">03 // OWN IT OUTRIGHT</div>
            <p className="mt-2 text-sm text-slate-300">
              The plan: you plug it in at your office or shop, and you own the machine and everything
              on it.
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
          >
            Match My Business to a Server Tier
            <ArrowRight className="h-4 w-4" />
          </a>
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Zero-sale, zero-rental, zero-brokerage data policy
          </span>
        </div>
      </section>
    </div>
  );
};
