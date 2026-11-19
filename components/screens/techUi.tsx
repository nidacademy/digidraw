'use client';

/**
 * Shared look of the app screens (Home, My Whiteboards, Favorites, Templates,
 * Settings): blueprint grid background, window-style headers, monospace labels
 * and brand-orange accents. The grid and animations live in app/globals.css
 * (.ad-blueprint, .ad-flow, .ad-cursor, .ad-pulse).
 */
import React from 'react';

/** Class strings for one theme. */
export function techStyles(isDarkMode: boolean) {
  const line = isDarkMode ? 'border-night-line' : 'border-sand-line';
  return {
    line,
    muted: isDarkMode ? 'text-zinc-400' : 'text-ink-soft',
    faint: isDarkMode ? 'text-zinc-500' : 'text-ink-soft/80',
    /** A framed surface above the grid. */
    panel: `rounded-2xl border ${isDarkMode ? 'bg-night-2/85 border-night-line' : 'bg-paper/90 border-sand-line'}`,
    /** Inner box inside a panel. */
    inset: `rounded-xl border ${isDarkMode ? 'border-night-line bg-night/40' : 'border-sand-line bg-white/60'}`,
    field: `h-10 px-3 rounded-lg border text-sm focus:outline-none focus:border-brand-500 focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_15%,transparent)] ${
      isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-white border-sand-line text-ink'
    }`,
    primaryBtn:
      'h-10 px-5 inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 hover:bg-brand-500 disabled:opacity-60 text-white text-sm font-bold shadow-[0_8px_24px_-10px_color-mix(in_srgb,var(--color-brand-500)_80%,transparent)] transition-colors',
    secondaryBtn: `h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg border text-sm font-bold transition-colors disabled:opacity-50 ${line} ${
      isDarkMode ? 'hover:bg-night-3' : 'hover:bg-white'
    }`,
    iconBtn: `p-1.5 rounded-md transition-colors ${isDarkMode ? 'text-zinc-400 hover:bg-night-3' : 'text-ink-soft hover:bg-cream'}`,
    /** Small monospace tag (category, status). */
    tag: `font-mono text-[10px] font-medium uppercase tracking-[0.06em] px-2 py-0.5 rounded border truncate ${
      isDarkMode ? 'border-night-line bg-night-3/60 text-zinc-400' : 'border-sand-line bg-cream text-ink-soft'
    }`,
    /** Clickable board/template card. */
    card: `group relative rounded-xl border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
      isDarkMode
        ? 'bg-night-2/90 border-night-line hover:border-brand-500/40 hover:shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-brand-500)_15%,transparent),0_18px_40px_-18px_color-mix(in_srgb,var(--color-brand-500)_35%,transparent)]'
        : 'bg-white/90 border-sand-line hover:border-brand-300 hover:shadow-[0_18px_40px_-20px_rgba(94,48,14,0.35)]'
    }`,
  };
}

/** "My Whiteboards" → "my-whiteboards", for paths and command-style labels. */
export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Scrolling screen on the blueprint grid. `narrow` for form pages (Settings); board screens use the full width. */
export function ScreenShell({ isDarkMode, narrow = false, children }: { isDarkMode: boolean; narrow?: boolean; children: React.ReactNode }) {
  const gridVars = (isDarkMode
    ? { '--grid-line': 'rgba(255,255,255,0.045)', '--grid-line-soft': 'rgba(255,255,255,0.018)' }
    : { '--grid-line': 'rgba(94,48,14,0.08)', '--grid-line-soft': 'rgba(94,48,14,0.035)' }) as React.CSSProperties;
  return (
    <div style={gridVars} className={`ad-blueprint flex-1 h-screen overflow-y-auto ${isDarkMode ? 'bg-night text-zinc-100' : 'bg-cream text-ink'}`}>
      <div className={`${narrow ? 'max-w-5xl' : 'max-w-[1500px]'} mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-7`}>{children}</div>
    </div>
  );
}

/** Top bar of a window: traffic lights, a path and a live status. */
export function WindowBar({ path, status, isDarkMode }: { path: string; status?: React.ReactNode; isDarkMode: boolean }) {
  const t = techStyles(isDarkMode);
  return (
    <div className={`flex items-center gap-3 px-4 h-10 border-b font-mono text-[11px] ${t.line} ${t.muted}`}>
      <span className="flex gap-1.5" aria-hidden>
        <span className="w-2.5 h-2.5 rounded-full bg-red-400/80" />
        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
      </span>
      <span className="truncate">{path}</span>
      {status && (
        <span className="ml-auto flex items-center gap-2 shrink-0">
          <span className="ad-pulse w-1.5 h-1.5 rounded-full bg-emerald-500" />
          {status}
        </span>
      )}
    </div>
  );
}

export interface Stat {
  label: string;
  value: string;
}

/** Bottom bar of numbers, monospace, two columns on phones. */
export function StatsBar({ stats, isDarkMode }: { stats: Stat[]; isDarkMode: boolean }) {
  const t = techStyles(isDarkMode);
  const cols = stats.length >= 4 ? 'sm:grid-cols-4' : stats.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
  return (
    <dl className={`relative grid grid-cols-2 ${cols} border-t font-mono ${t.line}`}>
      {stats.map((st, i) => (
        <div
          key={st.label}
          className={`px-6 sm:px-8 py-3 ${i % 2 ? `border-l ${t.line}` : ''} ${i >= 2 ? `border-t sm:border-t-0 ${t.line}` : ''} ${
            i === 2 ? `sm:border-l ${t.line}` : ''
          }`}
        >
          <dt className={`text-[10px] uppercase tracking-[0.14em] ${t.muted}`}>{st.label}</dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums truncate">{st.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Screen header in a window frame: icon, `// eyebrow`, title, subtitle, actions and optional stats. */
export function PageHeader({
  isDarkMode,
  icon,
  path,
  status,
  eyebrow,
  title,
  subtitle,
  actions,
  stats,
}: {
  isDarkMode: boolean;
  icon: React.ReactNode;
  path: string;
  status?: React.ReactNode;
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  stats?: Stat[];
}) {
  const t = techStyles(isDarkMode);
  return (
    <header className={`relative overflow-hidden ${t.panel}`}>
      <WindowBar path={path} status={status} isDarkMode={isDarkMode} />
      <div
        aria-hidden
        className={`pointer-events-none absolute -right-24 -top-20 w-[24rem] h-[24rem] rounded-full blur-3xl ${
          isDarkMode ? 'bg-brand-500/[0.08]' : 'bg-brand-200/35'
        }`}
      />
      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5 px-6 py-6 sm:px-8">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className={`w-11 h-11 shrink-0 rounded-lg border flex items-center justify-center text-brand-500 ${
              isDarkMode ? 'border-brand-500/30 bg-brand-500/10' : 'border-brand-200 bg-brand-50'
            }`}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-brand-500 truncate">{`// ${eyebrow}`}</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-black tracking-[-0.03em] leading-tight truncate">{title}</h1>
            {subtitle && <p className={`mt-1 text-sm ${t.muted}`}>{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {stats && <StatsBar stats={stats} isDarkMode={isDarkMode} />}
    </header>
  );
}

/** `01 / eyebrow` above a section title, with an optional `[count]` and action. */
export function SectionTitle({
  index,
  eyebrow,
  title,
  count,
  action,
  isDarkMode,
}: {
  index: string;
  eyebrow: string;
  title: string;
  count?: number;
  action?: React.ReactNode;
  isDarkMode: boolean;
}) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4">
      <div className="min-w-0">
        <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-brand-500">
          {index} <span className={isDarkMode ? 'text-zinc-600' : 'text-sand'}>/</span> {eyebrow}
        </p>
        <h2 className="text-2xl font-black tracking-[-0.02em] mt-1 flex items-baseline gap-2.5">
          <span className="truncate">{title}</span>
          {count !== undefined && (
            <span className={`font-mono text-xs font-medium ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>[{count}]</span>
          )}
        </h2>
      </div>
      {action}
    </div>
  );
}

/** A settings-style panel with a numbered monospace heading. */
export function Panel({
  isDarkMode,
  index,
  title,
  icon,
  description,
  children,
}: {
  isDarkMode: boolean;
  index: string;
  title: string;
  icon?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = techStyles(isDarkMode);
  return (
    <section className={`overflow-hidden ${t.panel}`}>
      <div className={`flex items-center gap-2.5 px-6 h-11 border-b font-mono text-[11px] uppercase tracking-[0.14em] ${t.line}`}>
        <span className="text-brand-500 font-medium">{index}</span>
        <span className={isDarkMode ? 'text-zinc-600' : 'text-sand'}>/</span>
        <span className={`flex items-center gap-2 ${t.muted}`}>
          {icon}
          {slugify(title)}
        </span>
      </div>
      <div className="p-6">
        <h2 className="text-lg font-black tracking-[-0.02em]">{title}</h2>
        {description && <p className={`mt-1 mb-5 text-sm ${t.muted}`}>{description}</p>}
        {!description && <div className="mb-4" />}
        {children}
      </div>
    </section>
  );
}

/** L-shaped marks in the corners of a hovered card, like a selection in a design tool. */
export function CornerMarks() {
  const base =
    'pointer-events-none absolute w-2.5 h-2.5 border-brand-500 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity';
  return (
    <>
      <span aria-hidden className={`${base} -top-px -left-px border-t-2 border-l-2 rounded-tl-xl`} />
      <span aria-hidden className={`${base} -top-px -right-px border-t-2 border-r-2 rounded-tr-xl`} />
      <span aria-hidden className={`${base} -bottom-px -left-px border-b-2 border-l-2 rounded-bl-xl`} />
      <span aria-hidden className={`${base} -bottom-px -right-px border-b-2 border-r-2 rounded-br-xl`} />
    </>
  );
}

/** Status message (saved, exported, failed). */
export function Notice({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`px-4 py-2.5 rounded-lg border font-mono text-xs ${
        ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600' : 'bg-red-500/10 border-red-500/30 text-red-500'
      }`}
    >
      <span className="opacity-70">{ok ? '✓ ok' : '✗ error'} ·</span> {children}
    </div>
  );
}

/** Search field styled like a command palette. */
export function SearchBar({
  isDarkMode,
  value,
  onChange,
  placeholder,
  inputRef,
  shortcut,
}: {
  isDarkMode: boolean;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  inputRef?: React.Ref<HTMLInputElement>;
  shortcut?: string;
}) {
  const t = techStyles(isDarkMode);
  return (
    <label
      className={`flex items-center gap-3 h-12 px-4 rounded-xl border w-full transition-colors focus-within:border-brand-500 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_15%,transparent)] ${
        isDarkMode ? 'bg-night-2/90 border-night-line' : 'bg-white/90 border-sand-line'
      }`}
    >
      <svg viewBox="0 0 24 24" className={`w-4 h-4 shrink-0 ${t.muted}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="flex-1 min-w-0 bg-transparent outline-none text-sm placeholder:text-ink-soft/70"
      />
      {shortcut && (
        <kbd
          className={`hidden sm:inline-flex items-center px-1.5 h-6 rounded border font-mono text-[11px] ${
            isDarkMode ? 'border-night-line bg-night-3 text-zinc-400' : 'border-sand-line bg-cream text-ink-soft'
          }`}
        >
          {shortcut}
        </kbd>
      )}
    </label>
  );
}
