import React, { useState } from 'react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import { PlannedNotice } from '../components/PlannedNotice';
import { RoutePath } from '../config';

interface InstallPageProps {
  navigate: (to: RoutePath) => void;
}

const REPO = 'https://github.com/shareweaver/acpar-reference';
const RAW = 'https://raw.githubusercontent.com/shareweaver/acpar-reference/main';

const SYSTEMS = [
  {
    id: 'windows',
    label: 'Windows',
    acpar: 'acpar',
    where: 'Click the Start button, type PowerShell and open it. Paste this and press Enter:',
    command: `irm ${RAW}/install.ps1 | iex`,
    script: `${REPO}/blob/main/install.ps1`,
    changes: 'It makes one folder, .acpar, in your user folder, and adds the acpar command to your own account.',
    start: 'Windows cannot start the lock by itself yet. Run acpar start again after you restart the computer.',
    remove: 'Stop the lock and delete the .acpar folder in your user folder. Then remove .acpar\\bin from the Path setting of your account.',
  },
  {
    id: 'unix',
    label: 'Linux or Mac',
    acpar: '~/.local/bin/acpar', // A new Mac does not look in this folder by itself.
    where: 'Open a terminal. Paste this and press Enter:',
    command: `curl -fsSL ${RAW}/install.sh | sh`,
    script: `${REPO}/blob/main/install.sh`,
    changes: 'It makes one folder, .acpar, in your home folder, and adds the acpar command in .local/bin.',
    start: 'On Linux, acpar autostart on makes the lock start with the computer. On a Mac, run acpar start again after a restart.',
    remove: 'On Linux, run acpar autostart off. Stop the lock. Then delete .acpar and .local/bin/acpar in your home folder.',
  },
] as const;

const INSTALL_OUTPUT = `AI server:          http://127.0.0.1:11434 (Ollama)
This computer's ID: did:acpar:6b90a425...
Settings and keys:  ...

Installed. Now run:  acpar start`;

const CHECK_OUTPUT = `OK   A stranger was refused.
OK   Your own key gets through. Models: llama3.2:latest
OK   Your AI server is closed on this computer's network addresses,
     so neighbors cannot go around the lock.`;

const PROBLEMS = [
  {
    says: '“none is running here”',
    fix: 'The installer did not find your AI server. Start Ollama or LM Studio, then run acpar setup.',
  },
  {
    says: '“acpar” is not found',
    fix: 'On Windows, close the window and open a new one. On Linux or Mac, type ~/.local/bin/acpar instead of acpar.',
  },
  {
    says: '“Port 11435 is in use”',
    fix: 'The lock is probably already running in another window. If so, you can keep using that one.',
  },
  {
    says: '“BAD  Others on your network can go around the lock”',
    fix: 'Your AI server is open to your network. In Ollama’s settings, turn off “Expose Ollama to the network”.',
  },
];

const CommandBox: React.FC<{ command: string; name: string }> = ({ command, name }) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-xl border border-slate-800 bg-[#05080d] p-4 sm:flex-row sm:items-center sm:justify-between">
      <code className="min-w-0 break-words font-mono text-sm leading-relaxed text-emerald-300">{command}</code>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${name}`}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/50"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  );
};

const Output: React.FC<{ children: string }> = ({ children }) => (
  <>
    <p className="mt-4 text-base text-slate-300">You should see something like this:</p>
    <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60 p-4 font-mono text-sm leading-relaxed text-slate-300">
      <code>{children}</code>
    </pre>
  </>
);

const Step: React.FC<{ number: number; title: string; children: React.ReactNode }> = ({ number, title, children }) => (
  <li className="glass-panel rounded-2xl p-6 sm:p-8">
    <h2 className="font-display text-2xl font-bold text-white">
      <span className="text-emerald-400">{number}.</span> {title}
    </h2>
    {children}
  </li>
);

const OutsideLink: React.FC<{ href: string; children: React.ReactNode }> = ({ href, children }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 hover:text-emerald-300"
  >
    {children}
    <ExternalLink className="h-4 w-4 shrink-0" />
  </a>
);

export const InstallPage: React.FC<InstallPageProps> = ({ navigate }) => {
  const [systemId, setSystemId] = useState<(typeof SYSTEMS)[number]['id']>('windows');
  const system = SYSTEMS.find((s) => s.id === systemId) ?? SYSTEMS[0];
  const text = 'mt-3 text-base leading-relaxed text-slate-300';

  return (
    <div className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
      <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-emerald-400">
        <Download className="h-4 w-4" />
        Free · Open source · No account
      </div>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">How to install ACPAR</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-300">
        ACPAR puts a lock in front of the AI on your computer. Only agents on your list get through it. You install
        it by pasting one line, and then you test it yourself.
      </p>

      <PlannedNotice title="What we have tested">
        It passed on Linux (Ubuntu and Alpine), Mac (macOS 15 and 26) and Windows 10 and 11. The Mac and Windows 11 tests
        ran by script on GitHub’s test computers, so nobody has tried it on their own yet. No independent expert has
        checked it.
      </PlannedNotice>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold text-white">Before you start</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-slate-300">
          <li>
            You need an AI server on this computer, such as Ollama or LM Studio. Make sure it is running. No AI yet?{' '}
            <a
              href="/beginner"
              onClick={(e) => {
                e.preventDefault();
                navigate('/beginner');
              }}
              className="font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Start with the beginner path
            </a>
            .
          </li>
          <li>You need an internet connection for the download. The installer asks for no password.</li>
        </ul>
        <div className="mt-6 flex flex-wrap items-center gap-3" role="group" aria-label="Your computer">
          <span className="text-base font-semibold text-white">My computer runs:</span>
          {SYSTEMS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === systemId}
              onClick={() => setSystemId(s.id)}
              className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                s.id === systemId
                  ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-slate-500'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <ol className="mt-8 space-y-6">
        <Step number={1} title="Install it">
          <p className={text}>{system.where}</p>
          <CommandBox key={system.id} command={system.command} name="the install command" />
          <p className={text}>
            This line downloads our installer from GitHub and runs it. {system.changes} If you do not have Node.js 20 or
            newer, it also puts a private copy in that folder.
          </p>
          <p className="mt-3 text-base">
            <OutsideLink href={system.script}>Read the installer before you run it</OutsideLink>
          </p>
          <Output>{INSTALL_OUTPUT}</Output>
        </Step>

        <Step number={2} title="Turn on the lock">
          <CommandBox key={`start-${system.id}`} command={`${system.acpar} start`} name="the start command" />
          <p className={text}>
            Leave this window open. The lock runs until you close the window or press Ctrl+C. {system.start}
          </p>
        </Step>

        <Step number={3} title="Check that it works">
          <p className={text}>Open a second window and run this:</p>
          <CommandBox key={`check-${system.id}`} command={`${system.acpar} check`} name="the check command" />
          <Output>{CHECK_OUTPUT}</Output>
          <p className={text}>If a line starts with BAD, it says what is wrong.</p>
        </Step>

        <Step number={4} title="Point your apps at the lock">
          <p className={text}>
            In your chat app’s settings, find the address of your AI server and change it to this. For Ollama, only the
            last digit changes, from 4 to 5.
          </p>
          <CommandBox command="http://127.0.0.1:11435" name="the address" />
          <p className={text}>
            If the app asks for an OpenAI-style address, add /v1 to the end. If it asks for an API key, type any word.
          </p>
          <p className="mt-3 text-base">
            <OutsideLink href={`${REPO}/blob/main/examples/README.md`}>Settings for Open WebUI, LangChain and others</OutsideLink>
          </p>
        </Step>
      </ol>

      <section className="mt-10 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-6 sm:p-8">
        <h2 className="font-display text-2xl font-bold text-amber-200">What the lock does not do</h2>
        <p className={text}>
          It only controls requests that go through it. Programs on this computer can still reach your AI directly. The
          lock starts to matter when other computers or outside agents use your AI.
        </p>
      </section>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-white">If something goes wrong</h2>
        <dl className="mt-4 space-y-5">
          {PROBLEMS.map(({ says, fix }) => (
            <div key={says}>
              <dt className="text-base font-bold text-white">{says}</dt>
              <dd className="mt-1 text-base leading-relaxed text-slate-300">{fix}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-12">
        <h2 className="font-display text-2xl font-bold text-white">Later on</h2>
        <dl className="mt-4 space-y-5">
          <div>
            <dt className="text-base font-bold text-white">Let in another agent, or shut one out</dt>
            <dd className="mt-1 text-base leading-relaxed text-slate-300">
              Run acpar add my-agent, then stop and start the lock. To shut that agent out, run acpar remove my-agent.
            </dd>
          </div>
          <div>
            <dt className="text-base font-bold text-white">Use your AI from another computer</dt>
            <dd className="mt-1 text-base leading-relaxed text-slate-300">
              This takes more work, because you need your own web address.{' '}
              <OutsideLink href={`${REPO}#let-other-computers-in`}>Follow the full guide</OutsideLink>
            </dd>
          </div>
          <div>
            <dt className="text-base font-bold text-white">Update it</dt>
            <dd className="mt-1 text-base leading-relaxed text-slate-300">
              Stop the lock, run the install line again and start the lock. Your keys and settings stay.
            </dd>
          </div>
          <div>
            <dt className="text-base font-bold text-white">Remove it</dt>
            <dd className="mt-1 text-base leading-relaxed text-slate-300">
              {system.remove} This deletes your keys too. Then change your apps back to your AI server’s own address.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
};
