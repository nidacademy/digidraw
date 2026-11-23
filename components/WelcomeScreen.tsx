'use client';

import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Languages, Presentation, Shapes, Sparkles } from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import CreditLinks from '@/components/CreditLinks';
import { techStyles } from '@/components/screens/techUi';
import { DEFAULT_APPEARANCE, useAppearance } from '@/lib/appearance';
import { DEVELOPER } from '@/lib/credits';

/** Set once the welcome page has been closed (or skipped because boards exist). */
export const WELCOME_SEEN_KEY = 'skairo_welcome_seen_v1';

type Lang = 'en' | 'ar';

const TEXT = {
  en: {
    welcome: (name: string) => `Welcome to ${name}`,
    tagline: 'Ideas deserve a canvas.',
    features: [
      { title: 'Draw', body: 'Diagrams, lessons and mind maps on an endless whiteboard, with templates and a shape library.' },
      { title: 'Generate with AI', body: 'Describe a topic and get a full diagram, or let the AI Pen write text into your board.' },
      { title: 'Present', body: 'Frames become slides, with a laser pointer, spotlight and drawing tools.' },
    ],
    start: 'Get started',
    ai: 'Set up AI',
    credit: 'Developed by',
    other: 'العربية',
  },
  ar: {
    welcome: (name: string) => `مرحبًا بك في ${name}`,
    tagline: 'أفكارك تستحق لوحة.',
    features: [
      { title: 'ارسم', body: 'مخططات ودروس وخرائط ذهنية على سبورة بلا حدود، مع قوالب ومكتبة أشكال.' },
      { title: 'أنشئ بالذكاء الاصطناعي', body: 'صف موضوعًا واحصل على مخطط كامل، أو دع قلم الذكاء الاصطناعي يكتب في لوحتك.' },
      { title: 'اعرض', body: 'تتحول الإطارات إلى شرائح، مع مؤشر ليزر وإضاءة وأدوات رسم.' },
    ],
    start: 'ابدأ الآن',
    ai: 'إعداد الذكاء الاصطناعي',
    credit: 'تم التطوير بواسطة',
    other: 'English',
  },
} as const;

const ICONS = [Shapes, Sparkles, Presentation];

function systemLang(): Lang {
  try {
    return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

/**
 * First-launch page, shown before Home on a new install (see WhiteboardApp).
 * English or Arabic from the system language, with a switch. The name, logo and
 * tagline follow Settings → Customization; the credit does not change.
 */
export default function WelcomeScreen({
  isDarkMode,
  onStart,
  onSetUpAi,
}: {
  isDarkMode: boolean;
  onStart: () => void;
  onSetUpAi: () => void;
}) {
  const appearance = useAppearance();
  const [lang, setLang] = useState<Lang>(systemLang);
  const tx = TEXT[lang];
  const t = techStyles(isDarkMode);
  const rtl = lang === 'ar';
  // A tagline set by the user is shown as written; the default one is translated.
  const tagline = appearance.tagline === DEFAULT_APPEARANCE.tagline ? tx.tagline : appearance.tagline;
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      lang={lang}
      className={`relative flex-1 h-full overflow-y-auto ${isDarkMode ? 'bg-night text-zinc-100' : 'bg-cream text-ink'}`}
    >
      <button
        onClick={() => setLang(rtl ? 'en' : 'ar')}
        className={`absolute top-4 end-4 h-8 px-3 inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold ${t.iconBtn}`}
      >
        <Languages className="w-4 h-4" />
        {tx.other}
      </button>

      <div className="min-h-full max-w-3xl mx-auto px-6 py-14 flex flex-col items-center justify-center text-center">
        <AppLogo size={76} className="mb-6" />
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">{tx.welcome(appearance.appName)}</h1>
        {tagline && <p className={`mt-3 text-base sm:text-lg ${t.muted}`}>{tagline}</p>}

        <div className="mt-10 grid gap-3 sm:grid-cols-3 w-full text-start">
          {tx.features.map((f, i) => {
            const Icon = ICONS[i];
            return (
              <div key={f.title} className={`${t.panel} p-5`}>
                <span className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-brand-500/15 text-brand-500">
                  <Icon className="w-5 h-5" />
                </span>
                <p className="mt-3 font-semibold text-sm">{f.title}</p>
                <p className={`mt-1 text-[13px] leading-relaxed ${t.muted}`}>{f.body}</p>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <button onClick={onStart} autoFocus className={`${t.primaryBtn} h-11 px-6`}>
            {tx.start}
            <Arrow className="w-4 h-4" />
          </button>
          <button onClick={onSetUpAi} className={`${t.secondaryBtn} h-11 px-5`}>
            <Sparkles className="w-4 h-4" />
            {tx.ai}
          </button>
        </div>

        <div className={`mt-14 pt-6 border-t w-full flex flex-col items-center gap-3 ${t.line}`}>
          <p className={`text-xs ${t.muted}`}>
            {tx.credit} <span className={`font-semibold ${isDarkMode ? 'text-zinc-200' : 'text-ink'}`}>{DEVELOPER}</span>
          </p>
          <CreditLinks isDarkMode={isDarkMode} className="justify-center" />
        </div>
      </div>
    </div>
  );
}
