'use client';

import React from 'react';
import { ArrowUpRight, Github, Globe, Youtube } from 'lucide-react';
import { CREDIT_LINKS, type CreditLinkId } from '@/lib/credits';

const ICONS: Record<CreditLinkId, React.ComponentType<{ className?: string }>> = {
  website: Globe,
  youtube: Youtube,
  github: Github,
};

/** Nid Academy's website, YouTube and GitHub. In the desktop app they open in the browser. */
export default function CreditLinks({ isDarkMode, className = '' }: { isDarkMode: boolean; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      {CREDIT_LINKS.map(link => {
        const Icon = ICONS[link.id];
        return (
          <a
            key={link.id}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            dir="ltr"
            className={`group h-9 px-3 inline-flex items-center gap-2 rounded-lg border text-xs font-medium transition-colors hover:border-brand-500/60 hover:text-brand-500 ${
              isDarkMode ? 'border-night-line bg-night-3/50 text-zinc-300' : 'border-sand-line bg-white text-ink-soft'
            }`}
          >
            <Icon className="w-4 h-4" />
            {link.label}
            <ArrowUpRight className="w-3 h-3 -ms-0.5 opacity-40 transition-all group-hover:opacity-100 group-hover:-translate-y-px group-hover:translate-x-px" />
          </a>
        );
      })}
    </div>
  );
}
