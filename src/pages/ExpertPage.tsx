import React from 'react';
import {
  Terminal,
  Cpu,
  Server,
  ShieldCheck,
  Network,
  ArrowRight,
  Layers,
  Mic,
  Film,
  Bot,
} from 'lucide-react';
import { RoutePath } from '../config';

interface ExpertPageProps {
  navigate: (to: RoutePath) => void;
}

export const ExpertPage: React.FC<ExpertPageProps> = ({ navigate }) => {
  return (
    <div className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
      {/* Header */}
      <div className="max-w-3xl">
        <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
          Technical Path // Engineers, DevOps &amp; Sovereign Builders
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Self-Hosted Open-Weight Architecture &amp; ACPAR Reference
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-slate-300">
          Direct specifications for teams deploying local open-weight LLMs, voice synthesis, and
          isolated agent infrastructure—paired with self-certifying{' '}
          <code className="text-emerald-300">did:acpar</code> identity for public-facing agents.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <a
            href="/protocol"
            onClick={(e) => {
              e.preventDefault();
              navigate('/protocol');
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Inspect ACPAR 4-Layer Spec
            <ShieldCheck className="h-4 w-4" />
          </a>
          <a
            href="/diagnostic"
            onClick={(e) => {
              e.preventDefault();
              navigate('/diagnostic');
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-emerald-500/50"
          >
            Run Hardware Sizing Diagnostic
            <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Hardware Tiers Comparison */}
      <section className="mt-14">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-amber-300">
          <Server className="h-4 w-4" />
          Reference Hardware Tiers
        </div>
        <h2 className="mt-2 font-display text-3xl font-bold text-white">
          Minimum Viable vs. Scalable Sovereign Server
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="glass-panel rounded-2xl p-7">
            <div className="flex items-center justify-between">
              <span className="rounded bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300">
                TIER 01 // ENTRY NODE
              </span>
              <Cpu className="h-5 w-5 text-emerald-400" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-semibold text-white">
              Minimum Viable Sovereign Box
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              Ideal for powering multiple websites/apps, 8B–32B LLMs, local TTS/STT, and RAG at \$0
              per token.
            </p>
            <ul className="mt-5 space-y-2.5 font-mono text-xs text-slate-300">
              <li>• GPU / VRAM: 24 GB VRAM (1× RTX 3090 / 4090 or RTX 4000 Ada 20GB)</li>
              <li>• CPU / RAM: 8–12 core CPU + 64 GB DDR4/DDR5</li>
              <li>• Storage: 2 TB NVMe Gen4 SSD</li>
              <li>• Power: 850W+ 80+ Gold PSU + 1500VA Pure Sine Wave UPS</li>
              <li>• Footprint: Quiet workstation / home-office 15A circuit</li>
            </ul>
          </div>

          <div className="glass-panel rounded-2xl border-amber-500/30 p-7">
            <div className="flex items-center justify-between">
              <span className="rounded bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-amber-300">
                TIER 02 // SCALABLE PRODUCTION
              </span>
              <Layers className="h-5 w-5 text-amber-300" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-semibold text-white">
              Safest Scalable Multi-GPU Server
            </h3>
            <p className="mt-2 text-sm text-slate-400">
              Built for 70B+ models, concurrent agent fleets, ECC reliability, and hardware ready for future ACPAR attestation.
            </p>
            <ul className="mt-5 space-y-2.5 font-mono text-xs text-slate-300">
              <li>• Platform: AMD EPYC (SP3/SP5) or Threadripper PRO (64–128 PCIe lanes + IPMI)</li>
              <li>• Memory: 128 GB – 256 GB ECC Registered DDR5 (expandable)</li>
              <li>• GPU Path: 2× 24–48 GB GPUs → scales to 4× GPUs (96–192 GB VRAM)</li>
              <li>• Storage: 2× 4 TB Enterprise NVMe in ZFS Mirror / RAID 1</li>
              <li>• Trust Root: Discrete TPM 2.0 + AMD SEV-SNP / Intel TDX + optional HSM</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Open-Weight Local Stack Matrix */}
      <section className="mt-16">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-emerald-400">
          <Terminal className="h-4 w-4" />
          Open-Weight Workload Replacement Matrix
        </div>
        <h2 className="mt-2 font-display text-3xl font-bold text-white">
          Replacing Cloud API Spend Across Apps
        </h2>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <Bot className="h-6 w-6 text-emerald-400" />
            <h3 className="mt-4 font-display text-xl font-semibold text-white">
              LLMs &amp; Agent Routing
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              Serve <strong className="text-white">Qwen 2.5 (14B–32B / 72B)</strong>,{' '}
              <strong className="text-white">Llama 3.1/3.3</strong>, and{' '}
              <strong className="text-white">DeepSeek</strong> behind{' '}
              <code className="text-emerald-300">vLLM</code> or{' '}
              <code className="text-emerald-300">Ollama</code> +{' '}
              <code className="text-emerald-300">LiteLLM</code> as a drop-in OpenAI-compatible
              gateway.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <Mic className="h-6 w-6 text-amber-300" />
            <h3 className="mt-4 font-display text-xl font-semibold text-white">
              Voice (TTS &amp; STT)
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              Replace per-character cloud TTS bills with open-weight{' '}
              <strong className="text-white">Fish Speech</strong>,{' '}
              <strong className="text-white">Kokoro-82M</strong>,{' '}
              <strong className="text-white">Chatterbox</strong>, or{' '}
              <strong className="text-white">F5-TTS</strong>, paired with{' '}
              <strong className="text-white">Faster-Whisper</strong> for real-time STT.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <Film className="h-6 w-6 text-sky-300" />
            <h3 className="mt-4 font-display text-xl font-semibold text-white">
              Local Video Prototyping
            </h3>
            <p className="mt-2 text-sm text-slate-300">
              Run <strong className="text-white">Wan 2.1/2.2</strong> or{' '}
              <strong className="text-white">LTX-Video</strong> locally for unlimited B-roll,
              drafts, and storyboarding while reserving cloud video credits strictly for final hero
              renders.
            </p>
          </div>
        </div>
      </section>

      {/* Network & Security Topology */}
      <section className="mt-16 glass-panel rounded-2xl p-7 sm:p-9">
        <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-sky-300">
          <Network className="h-4 w-4" />
          Zero-Exposed-Port Isolation Pattern
        </div>
        <h2 className="mt-2 font-display text-2xl font-bold text-white">
          Recommended Proxmox / VLAN Boundary for Sovereign Hosts
        </h2>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3 font-mono text-xs">
          <div className="rounded-xl border border-slate-800 bg-[#05080d] p-5">
            <div className="text-emerald-400">VM 01 // PUBLIC DMZ</div>
            <p className="mt-2 text-slate-300 leading-relaxed">
              Serves static frontends / API gateway behind Cloudflare Tunnel or WireGuard. Zero raw
              inbound ports exposed on your router.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#05080d] p-5">
            <div className="text-amber-300">VM 02 // PRIVATE AI ENGINE</div>
            <p className="mt-2 text-slate-300 leading-relaxed">
              GPU passthrough running vLLM, TTS, Whisper, and vector DB on an internal-only VLAN.
              Air-gapped models require zero ACPAR registration.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#05080d] p-5">
            <div className="text-sky-300">VM 03 // ACPAR SIGNING CORE</div>
            <p className="mt-2 text-slate-300 leading-relaxed">
              Holds the Ed25519 agent keys and runs the self-hosted Sentry gate. Hardware-backed and
              post-quantum keys are planned.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
