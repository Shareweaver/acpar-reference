import React from 'react';
import { Info } from 'lucide-react';

interface PlannedNoticeProps {
  title: string;
  children: React.ReactNode;
}

/** Says plainly that a service is not available yet. */
export const PlannedNotice: React.FC<PlannedNoticeProps> = ({ title, children }) => (
  <section className="mt-8 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-6">
    <div className="flex items-start gap-3">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
      <div>
        <h2 className="font-display text-lg font-bold text-white">{title}</h2>
        <p className="mt-1.5 text-base leading-relaxed text-slate-200">{children}</p>
      </div>
    </div>
  </section>
);
