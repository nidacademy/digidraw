'use client';

import { useEffect } from 'react';
import AppLogo from '@/components/AppLogo';
import { useAppearance } from '@/lib/appearance';

declare global {
  interface Window {
    /** Set by electron/preload.cjs in the desktop app. */
    digidrawDesktop?: {
      platform: string;
      setTitleBarTheme: (dark: boolean) => void;
      /** Missing in builds from before 0.6.1. */
      setPresenting?: (on: boolean) => void;
    };
  }
}

const platform = typeof window !== 'undefined' ? window.digidrawDesktop?.platform : undefined;

/**
 * The desktop app has no system title bar (`titleBarStyle: 'hidden'` in
 * electron/main.cjs): this strip takes its place. Windows draws its own
 * minimise / maximise / close buttons over its right end (`titleBarOverlay`, the
 * same height and colours); the Mac its traffic lights at the left, with the
 * name centred as in Mac apps. The browser keeps its own chrome.
 */
export const hasDesktopTitleBar = platform === 'win32' || platform === 'darwin';
const isMac = platform === 'darwin';

export default function DesktopTitleBar({ isDarkMode }: { isDarkMode: boolean }) {
  const appearance = useAppearance();

  useEffect(() => {
    window.digidrawDesktop?.setTitleBarTheme(isDarkMode);
  }, [isDarkMode]);

  return (
    <div
      className={`app-drag h-8 shrink-0 flex items-center gap-2 border-b text-xs select-none ${
        isMac ? 'justify-center px-[80px]' : 'pl-3 pr-[150px]'
      } ${
        isDarkMode ? 'bg-night-2 border-night-line text-zinc-400' : 'bg-paper border-sand-line text-ink-soft'
      }`}
    >
      <AppLogo size={16} className="shrink-0" />
      <span className="truncate font-medium">{appearance.appName}</span>
    </div>
  );
}
