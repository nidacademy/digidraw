'use client';

import { useEffect } from 'react';
import AppLogo from '@/components/AppLogo';
import { useAppearance } from '@/lib/appearance';

declare global {
  interface Window {
    /** Set by electron/preload.cjs in the desktop app. */
    skairoDesktop?: { platform: string; setTitleBarTheme: (dark: boolean) => void };
  }
}

/**
 * The Windows app has no system title bar or menu (`titleBarStyle: 'hidden'` in
 * electron/main.cjs): this strip takes its place, and Windows draws its own
 * minimise / maximise / close buttons over its right end (`titleBarOverlay`, the
 * same height and colours). The Mac app and the browser keep their own chrome.
 */
export const hasDesktopTitleBar = typeof window !== 'undefined' && window.skairoDesktop?.platform === 'win32';

export default function DesktopTitleBar({ isDarkMode }: { isDarkMode: boolean }) {
  const appearance = useAppearance();

  useEffect(() => {
    window.skairoDesktop?.setTitleBarTheme(isDarkMode);
  }, [isDarkMode]);

  return (
    <div
      className={`app-drag h-8 shrink-0 flex items-center gap-2 pl-3 pr-[150px] border-b text-xs select-none ${
        isDarkMode ? 'bg-night-2 border-night-line text-zinc-400' : 'bg-paper border-sand-line text-ink-soft'
      }`}
    >
      <AppLogo size={16} className="shrink-0" />
      <span className="truncate font-medium">{appearance.appName}</span>
    </div>
  );
}
