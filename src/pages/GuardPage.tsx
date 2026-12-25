import React from 'react';
import { ArrowRight, ExternalLink, Eye, PowerOff, ShieldCheck } from 'lucide-react';
import { PlannedNotice } from '../components/PlannedNotice';
import { RoutePath } from '../config';

interface GuardPageProps {
  navigate: (to: RoutePath) => void;
}

const REPO = 'https://github.com/shareweaver/acpar-reference';
const GUIDE = `${REPO}/tree/main/guard`;

const START = `git clone ${REPO}.git
cd acpar-reference
node guard/cli.js setup
node guard/cli.js watch`;

const EXAMPLE = `[HIGH] 2. A model name looks like one left by an intruder: zzvitals-beacon:latest
    If you did not add it, treat this computer as broken into: ...`;

const PROMISES = [
  { icon: Eye, title: 'It only watches, unless you say otherwise', text: 'You can let it ask your gate to put an agent on hold for 24 hours. That is off until you turn it on.' },
  { icon: PowerOff, title: 'You can always stop it', text: 'Press Ctrl+C and it ends at once. It does not restart itself or resist being closed.' },
  { icon: ShieldCheck, title: 'It reports to you, not to us', text: 'It sends us nothing and does not update itself. It refuses to watch anyone else’s computer.' },
];

const NOTICES = [
  'An Ollama that other devices on your network can reach',
  'An old Ollama version with a known security hole',
  'AI models that appear, change or have names intruders are known to use',
  'Changes to system files that intruders use to get back in',
  'Agents that ask for passwords, change your models or flood your server (needs the ACPAR gate)',
];

const MISSES = [
  'Viruses. Keep your normal antivirus and updates.',
  'What agents say. It does not read questions or answers.',
  'What agents do on other computers.',
  'An intruder who controls your computer. They can switch it off, so its silence is not proof that all is well.',
];

export const GuardPage: React.FC<GuardPageProps> = ({ navigate }) => (
  <div className="mx-auto max-w-5xl px-6 py-16 lg:px-8">
    <div className="max-w-3xl">
      <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
        <ShieldCheck className="h-4 w-4" />
        Free · Open source · Early version
      </div>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">ACPAR Guard</h1>
      <p className="mt-3 text-xl font-semibold text-emerald-300">The free anti-rogue agent for your AI server.</p>
      <p className="mt-4 text-lg leading-relaxed text-slate-300">
        It keeps an eye on the computer that runs your AI and tells you in plain words when something looks wrong. It
        makes it harder for a rogue agent or an intruder to go unnoticed. It does not make that impossible.
      </p>
    </div>

    <PlannedNotice title="This is an early version">
      We tested it on Linux with a real Ollama. On Windows 10 it runs and passes its own tests, but we have not tried it
      with a real Ollama there. It is untested on Mac, and no independent expert has checked it yet. For now it is best
      for people who are comfortable typing commands.
    </PlannedNotice>

    <section className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="font-display text-2xl font-bold text-white">What it looks for</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-base leading-relaxed text-slate-300">
          {NOTICES.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>
      <div className="glass-panel rounded-2xl p-6">
        <h2 className="font-display text-2xl font-bold text-white">What it does not catch</h2>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-base leading-relaxed text-slate-300">
          {MISSES.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>
    </section>

    <section className="mt-12">
      <h2 className="font-display text-2xl font-bold text-white">You stay in charge</h2>
      <div className="mt-5 grid grid-cols-1 gap-6 md:grid-cols-3">
        {PROMISES.map(({ icon: Icon, title, text }) => (
          <div key={title}>
            <Icon className="h-5 w-5 text-emerald-400" />
            <h3 className="mt-3 text-lg font-bold text-white">{title}</h3>
            <p className="mt-1.5 text-base leading-relaxed text-slate-300">{text}</p>
          </div>
        ))}
      </div>
    </section>

    <section className="mt-12">
      <h2 className="font-display text-2xl font-bold text-white">Try it</h2>
      <p className="mt-2 max-w-3xl text-base leading-relaxed text-slate-300">
        Run it on the computer that runs your AI. You need Git and Node.js 20 or newer. Set it up on a clean computer,
        because it compares later changes with what it saw on the first day.
      </p>
      <pre className="mt-4 overflow-x-auto rounded-2xl border border-slate-800 bg-[#05080d] p-5 font-mono text-sm leading-relaxed text-emerald-300">
        <code>{START}</code>
      </pre>
      <p className="mt-6 text-base leading-relaxed text-slate-300">When it finds something, it says what to do:</p>
      <pre className="mt-3 overflow-x-auto rounded-2xl border border-slate-800 bg-[#05080d] p-5 font-mono text-sm leading-relaxed text-emerald-300">
        <code>{EXAMPLE}</code>
      </pre>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <a
          href={GUIDE}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
        >
          Read the full guide and code
          <ExternalLink className="h-4 w-4" />
        </a>
        <a
          href="/transparency"
          onClick={(e) => {
            e.preventDefault();
            navigate('/transparency');
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/50"
        >
          Have your own AI check it
          <ArrowRight className="h-4 w-4" />
        </a>
      </div>
    </section>
  </div>
);
