'use client';

import React from 'react';
import { Github, Globe, Youtube } from 'lucide-react';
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
            className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-medium transition-colors ${
              isDarkMode
                ? 'border-night-line text-zinc-300 hover:bg-night-3 hover:text-zinc-100'
                : 'border-sand-line text-ink-soft hover:bg-white hover:text-ink'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {link.label}
          </a>
        );
      })}
    </div>
  );
}
