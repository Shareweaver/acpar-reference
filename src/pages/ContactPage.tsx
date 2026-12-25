import React, { useState } from 'react';
import { Mail, MapPin, Clock, Phone, Send, ShieldCheck, ArrowRight } from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';

interface ContactPageProps {
  navigate: (to: RoutePath) => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({ navigate }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('General Question');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setResult({ ok: false, text: 'Please fill in your name, email, and message.' });
      return;
    }

    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch('/api/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          bestTime: 'Email Follow-Up',
          notes: `[${topic}] ${message.trim()}`,
          recommendedPath: 'contact-inquiry',
          summaryText: `Contact Page Inquiry (${topic})\nFrom: ${name.trim()} <${email.trim()}>\n\n${message.trim()}`,
          profile: { source: 'contact-page', topic },
        }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: number; error?: string };
      if (!res.ok || !data.ok) {
        setResult({
          ok: false,
          text:
            data.error ||
            `Unable to submit right now. Please email ${CORPORATE_INFO.email} directly.`,
        });
      } else {
        setResult({
          ok: true,
          text: `Message #${data.id ?? ''} received! ${CORPORATE_INFO.entity} will follow up via email during business hours (${CORPORATE_INFO.hours}).`,
        });
        setMessage('');
      }
    } catch {
      setResult({
        ok: false,
        text: `Network issue submitting form. Please email ${CORPORATE_INFO.email} directly.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-6 py-16 lg:px-8">
      <div className="border-b border-slate-800 pb-8">
        <span className="font-mono text-xs uppercase tracking-widest text-emerald-400">
          Contact · {CORPORATE_INFO.entity}
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Contact {CORPORATE_INFO.brand}
        </h1>
        <p className="mt-4 text-base text-slate-300">
          Send a message below, email a hardware brief directly, or use our 2-Minute Hardware Finder
          for tailored sizing recommendations.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Direct Message Form */}
        <form
          onSubmit={handleSubmit}
          className="glass-panel rounded-2xl p-6 sm:p-8 space-y-5 lg:col-span-7"
        >
          <h2 className="font-display text-2xl font-semibold text-white">Send a Message</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="c-name" className="block text-xs font-semibold text-slate-300">
                Your Name *
              </label>
              <input
                id="c-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Jane Smith"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="c-email" className="block text-xs font-semibold text-slate-300">
                Email Address *
              </label>
              <input
                id="c-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourbusiness.com"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="c-topic" className="block text-xs font-semibold text-slate-300">
              Topic
            </label>
            <select
              id="c-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-emerald-400 focus:outline-none"
            >
              <option>General Question</option>
              <option>Hardware Brokering / Custom Build</option>
              <option>Hardware Leasing Inquiry</option>
              <option>ACPAR Protocol / Partnership</option>
              <option>Press &amp; Media Inquiry</option>
            </select>
          </div>

          <div>
            <label htmlFor="c-msg" className="block text-xs font-semibold text-slate-300">
              Message *
            </label>
            <textarea
              id="c-msg"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us how we can help..."
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          {result && (
            <div
              className={`rounded-xl border px-4 py-3 text-sm ${
                result.ok
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              }`}
            >
              {result.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Sending...' : 'Send Message'}
          </button>
        </form>

        {/* Corporate Details */}
        <div className="space-y-6 lg:col-span-5">
          <div className="glass-panel rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              {CORPORATE_INFO.entity} ({CORPORATE_INFO.entityType})
            </h2>
            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>
                  <div className="text-xs text-slate-400">Hardware Briefs</div>
                  <a
                    href={`mailto:${CORPORATE_INFO.briefEmail}`}
                    className="text-emerald-300 hover:underline"
                  >
                    {CORPORATE_INFO.briefEmail}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-xs text-slate-400">General &amp; Corporate Inquiries</div>
                  <a
                    href={`mailto:${CORPORATE_INFO.email}`}
                    className="text-emerald-300 hover:underline"
                  >
                    {CORPORATE_INFO.email}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-xs text-slate-400">Corporate Line</div>
                  <a href={CORPORATE_INFO.phoneHref} className="hover:text-emerald-300">
                    {CORPORATE_INFO.phoneDisplay}
                  </a>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{CORPORATE_INFO.address}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{CORPORATE_INFO.hours}</span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
            <div className="flex items-center gap-2 text-xs font-mono uppercase text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              Zero-Sale Privacy Promise
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              We never sell, rent, or broker your contact details. Need a hardware recommendation
              first?
            </p>
            <a
              href="/diagnostic"
              onClick={(e) => {
                e.preventDefault();
                navigate('/diagnostic');
              }}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300 hover:text-amber-200"
            >
              Launch 2-Minute Hardware Diagnostic
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
