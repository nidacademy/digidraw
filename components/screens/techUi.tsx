'use client';

/**
 * Shared look of the app screens (Home, My Whiteboards, Favorites, Templates,
 * Settings): a calm workspace style, plain surfaces, soft rounded cards, light
 * borders and one accent colour, matching the sidebar and editor. Some props
 * (`path`, `status`, `eyebrow`, `index`) are kept for the callers but are no
 * longer drawn. Animations live in app/globals.css (.ad-flow, .ad-cursor, .ad-pulse).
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
    panel: `rounded-2xl border ${isDarkMode ? 'bg-night-2 border-night-line' : 'bg-paper border-sand-line'}`,
    /** Inner box inside a panel. */
    inset: `rounded-xl border ${isDarkMode ? 'border-night-line bg-night/60' : 'border-sand-line bg-white'}`,
    field: `h-10 px-3 rounded-lg border text-sm focus:outline-none focus:border-brand-500 focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_15%,transparent)] ${
      isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-white border-sand-line text-ink'
    }`,
    primaryBtn:
      'h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white text-sm font-semibold transition-colors',
    secondaryBtn: `h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg border text-sm font-semibold transition-colors disabled:opacity-50 ${line} ${
      isDarkMode ? 'bg-night-3 hover:bg-night-line' : 'bg-white hover:bg-cream'
    }`,
    iconBtn: `p-1.5 rounded-md transition-colors ${isDarkMode ? 'text-zinc-400 hover:bg-night-3' : 'text-ink-soft hover:bg-cream'}`,
    /** Small tag (category, status). */
    tag: `text-[11px] font-medium px-2 py-0.5 rounded-md truncate ${
      isDarkMode ? 'bg-night-3 text-zinc-400' : 'bg-cream text-ink-soft'
    }`,
    /** Clickable board/template card. */
    card: `group relative rounded-xl border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
      isDarkMode
        ? 'bg-night-2 border-night-line hover:border-zinc-600 hover:bg-night-3/60'
        : 'bg-white border-sand-line hover:border-ink-soft/30 hover:shadow-[0_14px_32px_-18px_rgba(22,23,29,0.3)]'
    }`,
  };
}

/** "My Whiteboards" → "my-whiteboards", for paths and command-style labels. */
export const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Scrolling screen. `narrow` for form pages (Settings); board screens use the full width. */
export function ScreenShell({ isDarkMode, narrow = false, children }: { isDarkMode: boolean; narrow?: boolean; children: React.ReactNode }) {
  return (
    <div className={`flex-1 h-screen overflow-y-auto ${isDarkMode ? 'bg-night text-zinc-100' : 'bg-cream text-ink'}`}>
      <div className={`${narrow ? 'max-w-5xl' : 'max-w-[1500px]'} mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 space-y-8`}>{children}</div>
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

/** A row of small number tiles, two columns on phones. */
export function StatsBar({ stats, isDarkMode }: { stats: Stat[]; isDarkMode: boolean }) {
  const t = techStyles(isDarkMode);
  const cols = stats.length >= 4 ? 'sm:grid-cols-4' : stats.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';
  return (
    <dl className={`grid grid-cols-2 ${cols} gap-3`}>
      {stats.map(st => (
        <div key={st.label} className={`px-4 py-3 rounded-xl border ${t.line} ${isDarkMode ? 'bg-night-2' : 'bg-white'}`}>
          <dt className={`text-[12px] ${t.muted}`}>{st.label}</dt>
          <dd className="mt-0.5 text-lg font-semibold tabular-nums truncate">{st.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Screen header: icon, title, subtitle, actions and optional stat tiles. */
export function PageHeader({
  isDarkMode,
  icon,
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
    <header className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center text-brand-500 ${
              isDarkMode ? 'bg-brand-500/15' : 'bg-brand-50'
            }`}
          >
            {icon}
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight leading-tight truncate">{title}</h1>
            {subtitle && <p className={`mt-0.5 text-sm ${t.muted}`}>{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
      </div>
      {stats && <StatsBar stats={stats} isDarkMode={isDarkMode} />}
    </header>
  );
}

/** Section title with an optional count and action. */
export function SectionTitle({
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
    <div className="flex items-center justify-between gap-4 mb-4">
      <h2 className="min-w-0 text-lg font-semibold tracking-tight flex items-center gap-2">
        <span className="truncate">{title}</span>
        {count !== undefined && (
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-medium tabular-nums ${
              isDarkMode ? 'bg-night-3 text-zinc-400' : 'bg-sand/70 text-ink-soft'
            }`}
          >
            {count}
          </span>
        )}
      </h2>
      {action}
    </div>
  );
}

/** A settings-style panel: icon, title, description, content. */
export function Panel({
  isDarkMode,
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
    <section className={`${t.panel} p-6`}>
      <h2 className="text-base font-semibold tracking-tight flex items-center gap-2">
        {icon && <span className="text-brand-500">{icon}</span>}
        {title}
      </h2>
      {description && <p className={`mt-1 mb-5 text-sm ${t.muted}`}>{description}</p>}
      {!description && <div className="mb-4" />}
      {children}
    </section>
  );
}

/** Formerly corner marks on hovered cards; the workspace style shows none (kept so callers still compile). */
export function CornerMarks() {
  return null;
}

/** Status message (saved, exported, failed). */
export function Notice({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={`px-4 py-2.5 rounded-lg border text-[13px] ${
        ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600' : 'bg-red-500/10 border-red-500/30 text-red-500'
      }`}
    >
      {ok ? '✓' : '✗'} {children}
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
      className={`flex items-center gap-3 h-11 px-4 rounded-xl border w-full transition-colors focus-within:border-brand-500 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-500)_15%,transparent)] ${
        isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'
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
