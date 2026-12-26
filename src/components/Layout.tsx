import React, { useEffect, useRef, useState } from 'react';
import {
  Menu,
  X,
  Mail,
  Phone,
  MapPin,
  Clock,
  Sun,
  Moon,
  ChevronDown,
} from 'lucide-react';
import { CORPORATE_INFO, RoutePath } from '../config';
import languages from '../languages.json';

const LANGUAGES: { code: string; lang: string; name: string }[] = languages;

interface LayoutProps {
  currentPath: RoutePath;
  navigate: (to: RoutePath) => void;
  children: React.ReactNode;
}

const TOP_NAV_ITEMS: { path: RoutePath; label: string }[] = [
  { path: '/', label: 'Overview' },
  { path: '/transparency', label: 'Transparency' },
  { path: '/guide', label: 'Free E-Book' },
  { path: '/faq', label: 'FAQ' },
  { path: '/protocol', label: 'ACPAR Protocol' },
];

const INFO_DROPDOWN_ITEMS: { path: RoutePath; label: string }[] = [
  { path: '/transparency', label: 'Transparency & Open-Source Audit' },
  { path: '/install', label: 'How to Install ACPAR' },
  { path: '/guard', label: 'ACPAR Guard (Early Version)' },
  { path: '/registry', label: 'did:acpar Registry Portal' },
  { path: '/download-llms', label: 'Download LLMs (One-Stop Shop)' },
  { path: '/choose-llm', label: 'Help Me Choose My LLM' },
  { path: '/choose-chat-app', label: 'Best Chat App & File Search' },
  { path: '/models', label: 'Open-Weight Models & Software' },
  { path: '/servers', label: 'AI Server Guide (Builds Planned)' },
  { path: '/leasing', label: 'Hardware Leasing (Planned)' },
  { path: '/guide', label: 'Free E-Book (PDF)' },
  { path: '/diagnostic', label: 'Hardware Diagnostic' },
  { path: '/protocol', label: 'ACPAR Protocol' },
  { path: '/press', label: 'Press & Policy Brief' },
  { path: '/contact', label: 'Contact' },
  { path: '/terms', label: 'Terms of Service' },
  { path: '/privacy', label: 'Privacy Policy' },
];

export const Layout: React.FC<LayoutProps> = ({ currentPath, navigate, children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);

  const [easyRead, setEasyRead] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ows-easy-read') === '1';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (easyRead) {
      root.classList.add('easy-read');
      window.localStorage.setItem('ows-easy-read', '1');
    } else {
      root.classList.remove('easy-read');
      window.localStorage.setItem('ows-easy-read', '0');
    }
  }, [easyRead]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handleNav = (e: React.MouseEvent, to: RoutePath) => {
    e.preventDefault();
    setMobileOpen(false);
    setInfoOpen(false);
    navigate(to);
  };

  const isInfoActive = INFO_DROPDOWN_ITEMS.some((item) => item.path === currentPath);

  return (
    <div className="flex min-h-screen flex-col bg-[#070a0f] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070a0f]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleNav(e, '/')}
            className="flex items-center gap-2.5 text-white transition hover:opacity-90"
          >
            <img
              src="/logo-crest.png"
              alt="Open Weight Source — Est. 2026 Crest"
              width={44}
              height={44}
              className="h-11 w-11 shrink-0 object-contain"
            />
            <div className="leading-tight">
              <div className="font-display text-sm font-bold tracking-tight text-white sm:text-base">
                openweightsource.com
              </div>
              <div className="font-mono text-[10px] uppercase tracking-widest text-amber-300/90">
                Sovereign Open-Weight AI
              </div>
            </div>
          </a>

          {/* Desktop Navigation — Overview, Free E-Book, FAQ, INFO Dropdown, Easy-Read */}
          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {TOP_NAV_ITEMS.map((item) => {
              const active = currentPath === item.path;
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleNav(e, item.path)}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}

            {/* INFO Dropdown */}
            <div ref={infoRef} className="relative">
              <button
                type="button"
                aria-expanded={infoOpen}
                aria-haspopup="menu"
                onClick={() => setInfoOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
                  isInfoActive || infoOpen
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                INFO
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${infoOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {infoOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-700/80 bg-[#0b111c] p-1.5 shadow-2xl shadow-black/50"
                >
                  {INFO_DROPDOWN_ITEMS.map((item) => {
                    const active = currentPath === item.path;
                    return (
                      <a
                        key={item.path}
                        role="menuitem"
                        href={item.path}
                        onClick={(e) => handleNav(e, item.path)}
                        className={`block rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                          active
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'text-slate-200 hover:bg-slate-800/80 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setEasyRead((v) => !v)}
              title="Toggle high-contrast light background and larger text"
              className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400 cursor-pointer"
            >
              {easyRead ? (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  Dark Mode
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-300" />
                  Easy-Read
                </>
              )}
            </button>
          </nav>

          {/* Mobile Controls */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setEasyRead((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {easyRead ? (
                <Moon className="h-3.5 w-3.5" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-300" />
              )}
              {easyRead ? 'Dark' : 'Easy-Read'}
            </button>
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex items-center justify-center rounded-lg border border-slate-800 p-2 text-slate-300 hover:bg-slate-800 cursor-pointer"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-slate-800 bg-[#0a0f18] px-6 py-4 md:hidden">
            <div className="flex flex-col space-y-1.5">
              {TOP_NAV_ITEMS.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleNav(e, item.path)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                    currentPath === item.path
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </a>
              ))}

              <div className="pt-2 pb-1 px-3 font-mono text-[11px] uppercase tracking-wider text-slate-500">
                INFO
              </div>
              {INFO_DROPDOWN_ITEMS.map((item) => (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => handleNav(e, item.path)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium ${
                    currentPath === item.path
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Global Footer — Strict Link Hygiene Enforced */}
      <footer className="border-t border-slate-800/80 bg-[#05080d]">
        <div className="mx-auto max-w-7xl px-6 py-14 lg:px-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
            {/* Brand & Attribution */}
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo-crest.png"
                  alt="Open Weight Source — Est. 2026 Crest"
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 object-contain"
                />
                <span className="font-display text-base font-bold text-white">
                  {CORPORATE_INFO.brand}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Sovereign, self-hosted open-weight intelligence and the ACPAR cryptographic trust
                layer—built as a decentralized immune system for intelligence without corporate
                vendor lock-in.
              </p>
              <p className="mt-4 text-xs text-slate-500">{CORPORATE_INFO.attribution}</p>
            </div>

            {/* Live Navigation */}
            <div className="md:col-span-2">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
                Platform
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li>
                  <a
                    href="/"
                    onClick={(e) => handleNav(e, '/')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Overview
                  </a>
                </li>
                <li>
                  <a
                    href="/guide"
                    onClick={(e) => handleNav(e, '/guide')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Free Plain-English E-Book
                  </a>
                </li>
                <li>
                  <a
                    href="/servers"
                    onClick={(e) => handleNav(e, '/servers')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    AI Server Guide (Builds Planned)
                  </a>
                </li>
                <li>
                  <a
                    href="/leasing"
                    onClick={(e) => handleNav(e, '/leasing')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Hardware Leasing (Planned)
                  </a>
                </li>
                <li>
                  <a
                    href="/download-llms"
                    onClick={(e) => handleNav(e, '/download-llms')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Download LLMs
                  </a>
                </li>
                <li>
                  <a
                    href="/choose-llm"
                    onClick={(e) => handleNav(e, '/choose-llm')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Help Me Choose My LLM
                  </a>
                </li>
                <li>
                  <a
                    href="/choose-chat-app"
                    onClick={(e) => handleNav(e, '/choose-chat-app')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Best Chat App &amp; File Search
                  </a>
                </li>
                <li>
                  <a
                    href="/models"
                    onClick={(e) => handleNav(e, '/models')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Open-Weight Models
                  </a>
                </li>
                <li>
                  <a
                    href="/faq"
                    onClick={(e) => handleNav(e, '/faq')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    FAQ
                  </a>
                </li>
                <li>
                  <a
                    href="/diagnostic"
                    onClick={(e) => handleNav(e, '/diagnostic')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Hardware Diagnostic
                  </a>
                </li>
                <li>
                  <a
                    href="/protocol"
                    onClick={(e) => handleNav(e, '/protocol')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    ACPAR Protocol
                  </a>
                </li>
              </ul>
            </div>

            {/* Info, Roadmap & Legal — Non-clickable items use aria-disabled="true" */}
            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
                Info &amp; Legal
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li>
                  <a
                    href="/contact"
                    onClick={(e) => handleNav(e, '/contact')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Contact
                  </a>
                </li>
                <li>
                  <a
                    href="/press"
                    onClick={(e) => handleNav(e, '/press')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Press &amp; Policy Brief
                  </a>
                </li>
                <li>
                  <a
                    href="/terms"
                    onClick={(e) => handleNav(e, '/terms')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Terms of Service
                  </a>
                </li>
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => handleNav(e, '/privacy')}
                    className="text-slate-400 transition hover:text-emerald-300"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/transparency"
                    onClick={(e) => handleNav(e, '/transparency')}
                    className="text-emerald-400 transition hover:text-emerald-300"
                  >
                    Transparency &amp; Open-Source Audit
                  </a>
                </li>
                <li>
                  <a
                    href="/install"
                    onClick={(e) => handleNav(e, '/install')}
                    className="text-emerald-400 transition hover:text-emerald-300"
                  >
                    How to Install ACPAR
                  </a>
                </li>
                <li>
                  <a
                    href="/guard"
                    onClick={(e) => handleNav(e, '/guard')}
                    className="text-emerald-400 transition hover:text-emerald-300"
                  >
                    ACPAR Guard (Early Version)
                  </a>
                </li>
                <li>
                  <a
                    href="/registry"
                    onClick={(e) => handleNav(e, '/registry')}
                    className="text-emerald-400 transition hover:text-emerald-300"
                  >
                    did:acpar Registry Portal
                  </a>
                </li>
                <li>
                  <span
                    aria-disabled="true"
                    className="cursor-not-allowed text-slate-600 select-none"
                  >
                    Sentinel Validator Network (Upcoming)
                  </span>
                </li>
              </ul>
            </div>

            {/* ShareWeaver LLC Contact Details */}
            <div className="md:col-span-3">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-300">
                {CORPORATE_INFO.entity} ({CORPORATE_INFO.entityType})
              </h3>
              <ul className="mt-3 space-y-2.5 text-xs text-slate-400">
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{CORPORATE_INFO.address}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <a
                    href={`mailto:${CORPORATE_INFO.email}`}
                    className="transition hover:text-emerald-300"
                  >
                    {CORPORATE_INFO.email}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <a
                    href={CORPORATE_INFO.phoneHref}
                    className="transition hover:text-emerald-300"
                  >
                    {CORPORATE_INFO.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{CORPORATE_INFO.hours}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <span>Zero-sale, zero-rental, zero-brokerage data policy · ACPAR Protocol Patent Pending.</span>
            {LANGUAGES.length > 0 && (
              <span className="flex flex-wrap gap-3">
                {LANGUAGES.map(({ code, lang, name }) => (
                  <a key={code} href={`/${code}/`} lang={lang} className="transition hover:text-emerald-300">
                    {name}
                  </a>
                ))}
              </span>
            )}
          </div>
          {LANGUAGES.length > 0 && (
            <p className="mt-3 text-xs text-slate-500">
              Our other languages were translated by AI. If something is translated badly or is confusing, please email{' '}
              <a href="mailto:translation@openweightsource.com" className="text-emerald-400 hover:text-emerald-300">
                translation@openweightsource.com
              </a>{' '}
              so we can fix it.
            </p>
          )}
        </div>
      </footer>
    </div>
  );
};
