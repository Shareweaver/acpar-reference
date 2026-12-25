import React, { useState } from 'react';
import { Share2, Check } from 'lucide-react';
import { CORPORATE_INFO } from '../config';

interface SharePartnerButtonProps {
  pageTitle?: string;
  pagePath?: string;
  className?: string;
}

export const SharePartnerButton: React.FC<SharePartnerButtonProps> = ({
  pageTitle = 'Own Your Own Business AI — Plain-English Guide',
  pagePath = '/beginner',
  className = '',
}) => {
  const [status, setStatus] = useState<'idle' | 'shared' | 'copied'>('idle');

  const url = `https://openweightsource.com${pagePath}`;
  const shareMessage = `${pageTitle}\n\nTake a look at this plain-English guide to owning private, in-house business AI (no cloud lock-in, no data sales): ${url}\n\nQuestions? ShareWeaver LLC: ${CORPORATE_INFO.phoneDisplay} | ${CORPORATE_INFO.briefEmail}`;

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: pageTitle,
          text: `Take a look at this plain-English guide to owning private business AI:`,
          url,
        });
        setStatus('shared');
        setTimeout(() => setStatus('idle'), 2500);
        return;
      } catch {
        // Fall through to clipboard copy if user dismissed or share unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(shareMessage);
      setStatus('copied');
      setTimeout(() => setStatus('idle'), 3000);
    } catch {
      window.location.href = `mailto:?subject=${encodeURIComponent(pageTitle)}&body=${encodeURIComponent(
        shareMessage
      )}`;
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      className={`no-print inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-emerald-400 cursor-pointer ${className}`}
    >
      {status === 'copied' || status === 'shared' ? (
        <>
          <Check className="h-4 w-4 text-emerald-400" />
          {status === 'shared' ? 'Shared!' : 'Copied Note & Link to Share!'}
        </>
      ) : (
        <>
          <Share2 className="h-4 w-4 text-amber-300" />
          Share With Your Business Partner or IT Person
        </>
      )}
    </button>
  );
};
