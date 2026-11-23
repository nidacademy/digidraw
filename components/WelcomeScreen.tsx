'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CornerDownLeft,
  Languages,
  Lightbulb,
  Presentation,
  Shapes,
  Sparkles,
  Workflow,
} from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import CreditLinks from '@/components/CreditLinks';
import { DEFAULT_APPEARANCE, useAppearance } from '@/lib/appearance';
import { APP_VERSION, DEVELOPER } from '@/lib/credits';

/** Set once the welcome page has been closed (or skipped because boards exist). */
export const WELCOME_SEEN_KEY = 'skairo_welcome_seen_v1';

type Lang = 'en' | 'ar';

const TEXT = {
  en: {
    status: 'workspace ready',
    welcome: 'Welcome to',
    tagline: 'Ideas deserve a canvas.',
    intro: 'An intelligent visual workspace: sketch, generate with AI and present, all on one board.',
    features: [
      { tag: 'draw', title: 'Draw', body: 'Diagrams, lessons and mind maps on an endless whiteboard, with templates and a shape library.' },
      { tag: 'generate', title: 'Generate with AI', body: 'Describe a topic and get a full diagram, or let the AI Pen write text into your board.' },
      { tag: 'present', title: 'Present', body: 'Frames become slides, with a laser pointer, spotlight and drawing tools.' },
    ],
    pipeline: [
      { label: 'Your idea', meta: 'input' },
      { label: 'AI composer', meta: 'processing' },
      { label: 'Diagram', meta: 'canvas' },
      { label: 'Slides', meta: 'present' },
    ],
    pipelineTitle: 'pipeline',
    start: 'Get started',
    ai: 'Set up AI',
    enter: 'or press Enter',
    credit: 'Developed by',
    other: 'العربية',
  },
  ar: {
    status: 'مساحة العمل جاهزة',
    welcome: 'مرحبًا بك في',
    tagline: 'أفكارك تستحق لوحة.',
    intro: 'مساحة عمل بصرية ذكية: ارسم، وأنشئ بالذكاء الاصطناعي، واعرض، كل ذلك على لوحة واحدة.',
    features: [
      { tag: 'draw', title: 'ارسم', body: 'مخططات ودروس وخرائط ذهنية على سبورة بلا حدود، مع قوالب ومكتبة أشكال.' },
      { tag: 'generate', title: 'أنشئ بالذكاء الاصطناعي', body: 'صف موضوعًا واحصل على مخطط كامل، أو دع قلم الذكاء الاصطناعي يكتب في لوحتك.' },
      { tag: 'present', title: 'اعرض', body: 'تتحول الإطارات إلى شرائح، مع مؤشر ليزر وإضاءة وأدوات رسم.' },
    ],
    pipeline: [
      { label: 'فكرتك', meta: 'input' },
      { label: 'الذكاء الاصطناعي', meta: 'processing' },
      { label: 'مخطط', meta: 'canvas' },
      { label: 'شرائح', meta: 'present' },
    ],
    pipelineTitle: 'pipeline',
    start: 'ابدأ الآن',
    ai: 'إعداد الذكاء الاصطناعي',
    enter: 'أو اضغط Enter',
    credit: 'تم التطوير بواسطة',
    other: 'English',
  },
} as const;

const FEATURE_ICONS = [Shapes, Sparkles, Presentation];
const PIPELINE_ICONS = [Lightbulb, Sparkles, Workflow, Presentation];

function systemLang(): Lang {
  try {
    return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

/** Vertical dashed connector with moving dashes (direction-neutral, so it works in Arabic too). */
function Connector() {
  return (
    <svg width="2" height="22" viewBox="0 0 2 22" className="ms-[27px] block" aria-hidden>
      <line x1="1" y1="0" x2="1" y2="22" className="stroke-brand-500/25" strokeWidth="2" />
      <line x1="1" y1="0" x2="1" y2="22" className="stroke-brand-500 ad-flow" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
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
  const rtl = lang === 'ar';
  // A tagline set by the user is shown as written; the default one is translated.
  const tagline = appearance.tagline === DEFAULT_APPEARANCE.tagline ? tx.tagline : appearance.tagline;
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  // Enter anywhere on the page = Get started (buttons and links keep their own Enter).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest('button, a, input, textarea, select')) return;
      onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
  const faint = isDarkMode ? 'text-zinc-500' : 'text-ink-soft/70';
  const surface = isDarkMode ? 'bg-night-2/80 border-night-line' : 'bg-white/80 border-sand-line';
  const gridStyle = {
    '--grid-line': isDarkMode ? 'rgb(255 255 255 / 0.05)' : 'rgb(22 23 29 / 0.06)',
    '--grid-line-soft': isDarkMode ? 'rgb(255 255 255 / 0.025)' : 'rgb(22 23 29 / 0.03)',
    maskImage: 'radial-gradient(ellipse 80% 70% at 50% 35%, black 30%, transparent 100%)',
    WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 35%, black 30%, transparent 100%)',
  } as React.CSSProperties;

  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      lang={lang}
      className={`relative flex-1 h-full overflow-y-auto overflow-x-hidden ${isDarkMode ? 'bg-night text-zinc-100' : 'bg-cream text-ink'}`}
    >
      {/* Blueprint grid and accent glow behind everything. */}
      <div className="pointer-events-none absolute inset-0 ad-blueprint" style={gridStyle} aria-hidden />
      <div
        className="pointer-events-none absolute -top-40 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-[900px] h-[520px] rounded-full blur-3xl"
        style={{ background: `color-mix(in srgb, var(--color-brand-500) ${isDarkMode ? 22 : 14}%, transparent)` }}
        aria-hidden
      />

      <div className="relative min-h-full max-w-6xl mx-auto px-6 sm:px-10 flex flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-4 py-5">
          <div className="flex items-center gap-2.5">
            <AppLogo size={28} />
            <span className="font-semibold tracking-tight">{appearance.appName}</span>
            {APP_VERSION && (
              <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${surface} ${muted}`} dir="ltr">
                v{APP_VERSION}
              </span>
            )}
          </div>
          <button
            onClick={() => setLang(rtl ? 'en' : 'ar')}
            className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold backdrop-blur transition-colors ${surface} ${
              isDarkMode ? 'hover:bg-night-3' : 'hover:bg-white'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            {tx.other}
          </button>
        </header>

        {/* Hero */}
        <main className="flex-1 grid lg:grid-cols-[1.15fr_0.85fr] gap-12 items-center py-10">
          <div>
            <div className={`inline-flex items-center gap-2 h-7 px-3 rounded-full border font-mono text-[11px] backdrop-blur ${surface} ${muted}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 ad-pulse" />
              {tx.status}
            </div>
            <h1 className="mt-6 text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              {tx.welcome}{' '}
              <span
                className="bg-clip-text text-transparent"
                style={{ backgroundImage: 'linear-gradient(120deg, var(--color-brand-400), var(--color-brand-600))' }}
              >
                {appearance.appName}
              </span>
            </h1>
            {tagline && <p className="mt-4 text-xl sm:text-2xl font-medium tracking-tight">{tagline}</p>}
            <p className={`mt-3 max-w-xl text-[15px] leading-relaxed ${muted}`}>{tx.intro}</p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                onClick={onStart}
                className="h-12 px-6 inline-flex items-center gap-2 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-colors shadow-[0_10px_30px_-10px_var(--color-brand-500)]"
              >
                {tx.start}
                <Arrow className="w-4 h-4" />
              </button>
              <button
                onClick={onSetUpAi}
                className={`h-12 px-5 inline-flex items-center gap-2 rounded-xl border text-sm font-semibold backdrop-blur transition-colors ${surface} ${
                  isDarkMode ? 'hover:bg-night-3' : 'hover:bg-white'
                }`}
              >
                <Sparkles className="w-4 h-4 text-brand-500" />
                {tx.ai}
              </button>
              <span className={`hidden sm:inline-flex items-center gap-1.5 font-mono text-[11px] ${faint}`}>
                <kbd className={`inline-flex items-center justify-center w-6 h-6 rounded-md border ${surface}`}>
                  <CornerDownLeft className="w-3 h-3" />
                </kbd>
                {tx.enter}
              </span>
            </div>
          </div>

          {/* Pipeline card */}
          <div className={`rounded-2xl border backdrop-blur shadow-[0_30px_80px_-40px_rgba(0,0,0,0.5)] ${surface}`}>
            <div className={`flex items-center gap-1.5 px-4 h-10 border-b ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`} dir="ltr">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
              <span className={`ms-3 font-mono text-[11px] ${faint}`}>~/{appearance.appName.toLowerCase().replace(/\s+/g, '-')}/{tx.pipelineTitle}</span>
            </div>
            <div className="p-5">
              {tx.pipeline.map((step, i) => {
                const Icon = PIPELINE_ICONS[i];
                const hot = i === 1;
                return (
                  <React.Fragment key={step.meta}>
                    {i > 0 && <Connector />}
                    <div
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 ${
                        hot
                          ? isDarkMode
                            ? 'border-brand-500/60 bg-brand-500/10'
                            : 'border-brand-500/50 bg-brand-50'
                          : isDarkMode
                            ? 'border-night-line bg-night-3/60'
                            : 'border-sand-line bg-white'
                      }`}
                    >
                      <span
                        className={`w-8 h-8 shrink-0 rounded-lg inline-flex items-center justify-center ${
                          hot ? 'bg-brand-500 text-white' : isDarkMode ? 'bg-night-2 text-brand-400' : 'bg-cream text-brand-500'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0 text-sm font-semibold truncate">{step.label}</span>
                      <span className={`font-mono text-[10.5px] ${hot ? 'text-brand-500' : faint}`} dir="ltr">
                        {step.meta}
                      </span>
                      <span className={`w-1.5 h-1.5 rounded-full ${hot ? 'bg-brand-500 ad-pulse' : 'bg-emerald-500'}`} />
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </main>

        {/* Features */}
        <section className="grid sm:grid-cols-3 gap-3 pb-10">
          {tx.features.map((f, i) => {
            const Icon = FEATURE_ICONS[i];
            return (
              <div
                key={f.tag}
                className={`group rounded-2xl border p-5 backdrop-blur transition-colors ${surface} ${
                  isDarkMode ? 'hover:border-brand-500/50' : 'hover:border-brand-500/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-brand-500/15 text-brand-500">
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <span className={`font-mono text-[11px] ${faint}`} dir="ltr">
                    0{i + 1} / {f.tag}
                  </span>
                </div>
                <p className="mt-4 font-semibold">{f.title}</p>
                <p className={`mt-1.5 text-[13px] leading-relaxed ${muted}`}>{f.body}</p>
              </div>
            );
          })}
        </section>

        {/* Status bar: the credit */}
        <footer
          className={`mb-6 rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 backdrop-blur ${surface}`}
        >
          <p className={`text-xs ${muted}`}>
            <span className={`font-mono me-2 ${faint}`} dir="ltr">
              {'//'}
            </span>
            {tx.credit} <span className={`font-semibold ${isDarkMode ? 'text-zinc-100' : 'text-ink'}`}>{DEVELOPER}</span>
          </p>
          <CreditLinks isDarkMode={isDarkMode} />
        </footer>
      </div>
    </div>
  );
}
