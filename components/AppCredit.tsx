'use client';

import AppLogo from '@/components/AppLogo';
import NidMark from '@/components/NidMark';
import { useAppearance } from '@/lib/appearance';
import { APP_VERSION, CREDIT_LINKS, DEVELOPER } from '@/lib/credits';
import { techStyles } from '@/components/screens/techUi';

const YOUTUBE = CREDIT_LINKS.find(l => l.id === 'youtube')!.href;

/**
 * The app's logo, name and version with the "Developed by Nid Academy" credit.
 * Stacked (Settings → About) or `inline`: the credit beside the name, on one line (My whiteboards).
 */
export default function AppCredit({ isDarkMode, inline = false }: { isDarkMode: boolean; inline?: boolean }) {
  const appearance = useAppearance();
  const t = techStyles(isDarkMode);
  const name = (
    <p className="font-bold text-sm truncate">
      {appearance.appName}
      {APP_VERSION && <span className={`ms-2 font-medium ${t.muted}`}>v{APP_VERSION}</span>}
    </p>
  );
  const credit = (
    <p className={`text-xs ${t.muted} flex flex-wrap items-center gap-x-1.5 gap-y-0.5`}>
      Developed by
      <a
        href={YOUTUBE}
        target="_blank"
        rel="noopener noreferrer"
        title={`${DEVELOPER} on YouTube`}
        className="inline-flex items-center gap-1.5 font-semibold rounded hover:text-brand-500 hover:underline underline-offset-2 transition-colors"
      >
        <NidMark size={16} className="shrink-0" />
        {DEVELOPER}
      </a>
      <span aria-hidden>·</span>© {new Date().getFullYear()} {DEVELOPER}. All rights reserved.
    </p>
  );
  return (
    <div className="flex items-center gap-3 min-w-0">
      <AppLogo size={36} className="shrink-0" />
      {inline ? (
        <div className="min-w-0 flex flex-wrap items-center gap-x-4 gap-y-1">
          {name}
          <span aria-hidden className={`hidden sm:block h-4 w-px ${isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`} />
          {credit}
        </div>
      ) : (
        <div className="min-w-0">
          {name}
          {credit}
        </div>
      )}
    </div>
  );
}
