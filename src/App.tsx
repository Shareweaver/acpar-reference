import React, { useCallback, useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { BeginnerPage } from './pages/BeginnerPage';
import { GuidePage } from './pages/GuidePage';
import { ModelsPage } from './pages/ModelsPage';
import { ChooseLlmPage } from './pages/ChooseLlmPage';
import { ChooseChatAppPage } from './pages/ChooseChatAppPage';
import { DownloadLlmsPage } from './pages/DownloadLlmsPage';
import { ServersPage } from './pages/ServersPage';
import { LeasingPage } from './pages/LeasingPage';
import { ExpertPage } from './pages/ExpertPage';
import { FaqPage } from './pages/FaqPage';
import { ContactPage } from './pages/ContactPage';
import { ProtocolPage } from './pages/ProtocolPage';
import { RegistryPage } from './pages/RegistryPage';
import { TransparencyPage } from './pages/TransparencyPage';
import { InstallPage } from './pages/InstallPage';
import { GuardPage } from './pages/GuardPage';
import { DiagnosticPage } from './pages/DiagnosticPage';
import { PressPage } from './pages/PressPage';
import { TermsPage } from './pages/TermsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { normalizePath, RoutePath } from './config';

const PAGE_TITLES: Record<RoutePath, string> = {
  '/': 'openweightsource.com — Sovereign Open-Weight AI for Business Owners & Builders',
  '/beginner': 'Plain-English Beginner Path — openweightsource.com',
  '/guide': 'Free Printable E-Book: The Sovereign Machine — openweightsource.com',
  '/models': 'Open-Weight Models & Software Synopsis — openweightsource.com',
  '/choose-llm': 'Help Me Choose My LLM — openweightsource.com',
  '/choose-chat-app': 'Best Chat App & File Search — openweightsource.com',
  '/download-llms': 'Download Free Open-Weight LLMs & Apps — openweightsource.com',
  '/servers': 'What a Private AI Server Costs — Custom Builds Planned — openweightsource.com',
  '/leasing': 'Hardware Leasing (Planned) — openweightsource.com',
  '/expert': 'Expert Open-Weight Architecture & Hardware — openweightsource.com',
  '/faq': 'FAQ — Plain-English Answers About Private AI — openweightsource.com',
  '/contact': 'Contact — openweightsource.com',
  '/protocol': 'ACPAR & Sentry at the Gate Protocol — openweightsource.com',
  '/registry': 'Live did:acpar Registry Portal & Sentry Verifier — openweightsource.com',
  '/transparency': 'Transparency, Open-Source Audit & Self-Hosting — openweightsource.com',
  '/install': 'How to Install ACPAR — openweightsource.com',
  '/guard': 'ACPAR Guard: Free Anti-Rogue Agent for Your AI Server — openweightsource.com',
  '/diagnostic': 'Beginner AI Hardware Diagnostic Funnel — openweightsource.com',
  '/press': 'Press, Policy Brief & Media — openweightsource.com',
  '/terms': 'Terms of Service — openweightsource.com',
  '/privacy': 'Privacy Policy — openweightsource.com',
};

export const App: React.FC = () => {
  const [path, setPath] = useState<RoutePath>(() => normalizePath(window.location.pathname));

  const navigate = useCallback((to: RoutePath) => {
    if (window.location.pathname !== to) {
      window.history.pushState({}, '', to);
    }
    setPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.title = PAGE_TITLES[path];
  }, [path]);

  return (
    <Layout currentPath={path} navigate={navigate}>
      {path === '/' && <HomePage navigate={navigate} />}
      {path === '/beginner' && <BeginnerPage navigate={navigate} />}
      {path === '/guide' && <GuidePage navigate={navigate} />}
      {path === '/models' && <ModelsPage navigate={navigate} />}
      {path === '/choose-llm' && <ChooseLlmPage navigate={navigate} />}
      {path === '/choose-chat-app' && <ChooseChatAppPage navigate={navigate} />}
      {path === '/download-llms' && <DownloadLlmsPage navigate={navigate} />}
      {path === '/servers' && <ServersPage navigate={navigate} />}
      {path === '/leasing' && <LeasingPage navigate={navigate} />}
      {path === '/expert' && <ExpertPage navigate={navigate} />}
      {path === '/faq' && <FaqPage navigate={navigate} />}
      {path === '/contact' && <ContactPage navigate={navigate} />}
      {path === '/protocol' && <ProtocolPage navigate={navigate} />}
      {path === '/registry' && <RegistryPage navigate={navigate} />}
      {path === '/transparency' && <TransparencyPage navigate={navigate} />}
      {path === '/install' && <InstallPage navigate={navigate} />}
      {path === '/guard' && <GuardPage navigate={navigate} />}
      {path === '/diagnostic' && <DiagnosticPage navigate={navigate} />}
      {path === '/press' && <PressPage navigate={navigate} />}
      {path === '/terms' && <TermsPage navigate={navigate} />}
      {path === '/privacy' && <PrivacyPage navigate={navigate} />}
    </Layout>
  );
};

export default App;
