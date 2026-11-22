'use client';

import React, { useEffect, useRef, useState } from 'react';
import BoardThumbnail from '@/components/BoardThumbnail';
import AppLogo from '@/components/AppLogo';
import { useAppearance } from '@/lib/appearance';
import type { WhiteboardProject } from '@/types/whiteboard';
import { TEMPLATES, type BoardTemplate } from '@/lib/templates';
import type { ScreenType } from '@/components/Sidebar';
import { ArrowRight, Clock, Copy, Heart, Plus, Terminal, Trash2 } from 'lucide-react';
import { CornerMarks, ScreenShell, SearchBar, SectionTitle, StatsBar, techStyles } from '@/components/screens/techUi';

interface DashboardScreenProps {
  projects: WhiteboardProject[];
  onOpenBoard: (id: string) => void;
  onCreateNewBoard: () => void;
  onUseTemplate: (template: BoardTemplate) => void;
  onToggleFavorite: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onDuplicateBoard: (id: string) => void;
  onNavigate: (screen: ScreenType) => void;
  isDarkMode: boolean;
}

/** Short chip labels for the quick-start templates in the hero. */
const QUICK_STARTS: { title: string; label: string }[] = [
  { title: 'Microservices Architecture', label: 'Microservices' },
  { title: 'AWS Serverless Event-Driven System', label: 'Serverless' },
  { title: 'OAuth 2.0 Authorization Code Flow', label: 'OAuth flow' },
  { title: 'E-Commerce Database Schema', label: 'Database schema' },
];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function timeAgo(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} d ago`;
  return new Date(ts).toLocaleDateString();
}

/* ------------------------------ board card ------------------------------ */

function BoardCard({
  project,
  isDarkMode,
  onOpen,
  onToggleFavorite,
  onDuplicate,
  onDelete,
}: {
  project: WhiteboardProject;
  isDarkMode: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const count = project.elements.length;
  const iconBtn = `p-1.5 rounded-md transition-colors ${
    isDarkMode ? 'text-zinc-400 hover:bg-night-3' : 'text-ink-soft hover:bg-cream'
  }`;
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={e => e.key === 'Enter' && onOpen()}
      className={`${techStyles(isDarkMode).card} p-2.5 cursor-pointer`}
    >
      <CornerMarks />
      <div className={`rounded-lg overflow-hidden border ${isDarkMode ? 'border-night-line' : 'border-sand-line/70'}`}>
        <BoardThumbnail project={project} isDarkMode={isDarkMode} />
      </div>
      <div className="px-1.5 pt-3 pb-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-[15px] leading-snug tracking-tight truncate">
            {project.title}
          </h3>
          <button
            onClick={stop(onToggleFavorite)}
            className={`${iconBtn} -mt-1 -mr-1 ${project.isFavorite ? '!text-brand-500' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`}
            title={project.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
            aria-label={project.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart className={`w-4 h-4 ${project.isFavorite ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className={techStyles(isDarkMode).tag}>{project.category || 'Diagram'}</span>
          <div className="flex items-center gap-0.5">
            <span className={`flex items-center gap-1 text-[11px] mr-1 group-hover:hidden ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
              <Clock className="w-3 h-3" />
              {timeAgo(project.updatedAt)}
            </span>
            <div className="hidden group-hover:flex items-center">
              <button onClick={stop(onDuplicate)} className={iconBtn} title="Duplicate" aria-label="Duplicate">
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button onClick={stop(onDelete)} className={`${iconBtn} hover:!text-red-500`} title="Delete" aria-label="Delete">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        <div className={`mt-2 text-[12px] ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
          {count} {count === 1 ? 'element' : 'elements'}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------- hero illustration --------------------------- */

const NODES = [
  { id: 'client', x: 8, y: 92, w: 78, label: 'client' },
  { id: 'gateway', x: 128, y: 92, w: 90, label: 'api-gateway', hot: true },
  { id: 'auth', x: 262, y: 24, w: 86, label: 'auth-svc' },
  { id: 'orders', x: 262, y: 92, w: 86, label: 'orders-svc' },
  { id: 'db', x: 262, y: 160, w: 86, label: 'postgres' },
];
const H = 34;
const LINKS = [
  'M86 109 L128 109',
  'M218 104 C240 104 240 41 262 41',
  'M218 109 L262 109',
  'M218 114 C240 114 240 177 262 177',
];

/** A small system diagram whose connectors carry moving data. */
function SystemDiagram({ isDarkMode }: { isDarkMode: boolean }) {
  return (
    <svg viewBox="0 0 356 220" className="w-full h-auto" role="img" aria-label="Example system diagram">
      {LINKS.map(d => (
        <g key={d}>
          <path d={d} fill="none" className={isDarkMode ? 'stroke-night-line' : 'stroke-sand'} strokeWidth="2" />
          <path d={d} fill="none" className="stroke-brand-500 ad-flow" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
      {NODES.map(n => (
        <g key={n.id}>
          <rect
            x={n.x}
            y={n.y}
            width={n.w}
            height={H}
            rx="7"
            strokeWidth={n.hot ? 1.75 : 1.25}
            className={
              n.hot
                ? isDarkMode
                  ? 'fill-brand-500/15 stroke-brand-500'
                  : 'fill-brand-50 stroke-brand-500'
                : isDarkMode
                  ? 'fill-night-3 stroke-night-line'
                  : 'fill-white stroke-sand-line'
            }
          />
          <circle cx={n.x + 11} cy={n.y + H / 2} r="2.5" className={n.hot ? 'fill-brand-500' : 'fill-emerald-500'} />
          <text
            x={n.x + 20}
            y={n.y + H / 2 + 3.5}
            className={`font-mono ${n.hot ? 'fill-brand-500' : isDarkMode ? 'fill-zinc-300' : 'fill-ink'}`}
            fontSize="10.5"
          >
            {n.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/* -------------------------------- screen -------------------------------- */

const GRID = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4';

export default function DashboardScreen({
  projects,
  onOpenBoard,
  onCreateNewBoard,
  onUseTemplate,
  onToggleFavorite,
  onDeleteBoard,
  onDuplicateBoard,
  onNavigate,
  isDarkMode,
}: DashboardScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const q = searchQuery.trim().toLowerCase();

  // ⌘K / Ctrl+K jumps to the search, like a command palette.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const filtered = projects.filter(
    p => p.title.toLowerCase().includes(q) || (p.category ?? '').toLowerCase().includes(q),
  );
  const recent = [...filtered].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, q ? 12 : 7);
  const favorites = projects.filter(p => p.isFavorite);
  const quickStarts = QUICK_STARTS.map(qs => ({ ...qs, template: TEMPLATES.find(t => t.title === qs.title) })).filter(
    (qs): qs is typeof qs & { template: BoardTemplate } => !!qs.template,
  );
  const elementCount = projects.reduce((n, p) => n + p.elements.length, 0);
  const lastEdit = projects.length ? Math.max(...projects.map(p => p.updatedAt)) : null;

  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
  const appearance = useAppearance();
  const line = isDarkMode ? 'border-night-line' : 'border-sand-line';
  const card = (p: WhiteboardProject) => (
    <BoardCard
      key={p.id}
      project={p}
      isDarkMode={isDarkMode}
      onOpen={() => onOpenBoard(p.id)}
      onToggleFavorite={() => onToggleFavorite(p.id)}
      onDuplicate={() => onDuplicateBoard(p.id)}
      onDelete={() => onDeleteBoard(p.id)}
    />
  );

  const stats = [
    { label: 'Boards', value: String(projects.length) },
    { label: 'Favorites', value: String(favorites.length) },
    { label: 'Elements', value: elementCount.toLocaleString() },
    { label: 'Last edit', value: lastEdit ? timeAgo(lastEdit) : '—' },
  ];

  return (
    <ScreenShell isDarkMode={isDarkMode}>
        {/* ------------------------------ hero ------------------------------ */}
        <section className="space-y-5">
          <div
            className={`relative overflow-hidden rounded-2xl border ${
              isDarkMode ? 'bg-night-2 border-night-line' : 'bg-paper border-sand-line'
            }`}
          >
            <div className="relative grid lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] gap-6 lg:gap-10 items-center px-6 py-7 sm:px-8 sm:py-8">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <AppLogo size={36} className="w-9 h-9 shrink-0" />
                  <p className={`text-sm font-medium ${muted}`}>{appearance.tagline || 'Your visual workspace'}</p>
                </div>
                <h1 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight leading-tight">{greeting()}.</h1>
                <p className={`mt-2 text-base leading-relaxed max-w-xl ${muted}`}>
                  An intelligent visual workspace to sketch, think, design and create.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-2">
                  <button
                    onClick={onCreateNewBoard}
                    className="h-10 px-4 inline-flex items-center gap-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-colors"
                  >
                    <Plus className="w-4 h-4" strokeWidth={2.5} />
                    New whiteboard
                  </button>
                  <button
                    onClick={() => onNavigate('templates')}
                    className={`h-10 px-4 inline-flex items-center gap-1.5 rounded-lg border text-sm font-semibold transition-colors ${line} ${
                      isDarkMode ? 'bg-night-3 hover:bg-night-line' : 'bg-white hover:bg-cream'
                    }`}
                  >
                    All templates
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="mt-6">
                  <p className={`text-[12px] font-medium mb-2 ${muted}`}>Quick start</p>
                  <div className="flex flex-wrap gap-2">
                    {quickStarts.map(qs => (
                      <button
                        key={qs.title}
                        onClick={() => onUseTemplate(qs.template)}
                        title={`Start from the “${qs.title}” template`}
                        className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-lg text-[13px] font-medium transition-colors ${
                          isDarkMode
                            ? 'bg-night-3 text-zinc-300 hover:bg-night-line hover:text-white'
                            : 'bg-cream text-ink hover:bg-sand'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5 text-brand-500" strokeWidth={2.5} />
                        {qs.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="hidden lg:block">
                <SystemDiagram isDarkMode={isDarkMode} />
              </div>
            </div>
          </div>

          <StatsBar stats={stats} isDarkMode={isDarkMode} />
        </section>

        {/* ----------------------------- search ----------------------------- */}
        <SearchBar
          isDarkMode={isDarkMode}
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search whiteboards, categories…"
          inputRef={searchRef}
          shortcut="⌘K"
        />

        {/* ---------------------------- favorites ---------------------------- */}
        {favorites.length > 0 && !q && (
          <section>
            <SectionTitle index="01" eyebrow="pinned" title="Favorites" count={favorites.length} isDarkMode={isDarkMode} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {favorites.map(p => (
                <button
                  key={p.id}
                  onClick={() => onOpenBoard(p.id)}
                  className={`${techStyles(isDarkMode).card} flex items-center gap-3 p-2 pr-3 text-left`}
                >
                  <div className="w-24 shrink-0">
                    <BoardThumbnail project={p} isDarkMode={isDarkMode} className="!h-16 !rounded-lg" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm leading-snug truncate">{p.title}</p>
                    <p className={`mt-1 text-[12px] flex items-center gap-1 ${muted}`}>
                      <Clock className="w-3 h-3" />
                      {timeAgo(p.updatedAt)}
                    </p>
                  </div>
                  <Heart className="w-4 h-4 shrink-0 text-brand-500 fill-current" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ------------------------------ recent ----------------------------- */}
        <section>
          <SectionTitle
            index={favorites.length > 0 && !q ? '02' : '01'}
            eyebrow={q ? 'search' : 'continue_working'}
            title={q ? `Results for “${searchQuery.trim()}”` : 'Recent whiteboards'}
            count={recent.length}
            isDarkMode={isDarkMode}
            action={
              <button
                onClick={() => onNavigate('boards')}
                className="text-[13px] font-medium text-brand-500 hover:text-brand-400 inline-flex items-center gap-1"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            }
          />
          {recent.length ? (
            <div className={GRID}>
              {recent.map(card)}
              {!q && (
                <button
                  onClick={onCreateNewBoard}
                  className={`group min-h-[200px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-colors ${
                    isDarkMode
                      ? 'border-night-line text-zinc-400 hover:border-brand-500/60 hover:text-brand-400 hover:bg-night-2/60'
                      : 'border-sand text-ink-soft hover:border-brand-300 hover:text-brand-700 hover:bg-paper/70'
                  }`}
                >
                  <span className={`w-10 h-10 rounded-lg border flex items-center justify-center ${isDarkMode ? 'border-night-line' : 'border-sand-line'} group-hover:border-brand-500/60`}>
                    <Plus className="w-5 h-5" />
                  </span>
                  <span className="text-sm font-semibold">New whiteboard</span>
                  <span className="text-[12px] opacity-80">Blank canvas</span>
                </button>
              )}
            </div>
          ) : (
            <div
              className={`rounded-xl border border-dashed py-12 text-center ${
                isDarkMode ? 'border-night-line bg-night-2/60' : 'border-sand bg-paper/70'
              }`}
            >
              <Terminal className={`w-6 h-6 mx-auto mb-3 ${muted}`} />
              <p className="font-semibold">{q ? 'No whiteboards match your search.' : 'No whiteboards yet.'}</p>
              <p className={`text-[13px] mt-1.5 ${muted}`}>Start a blank board or pick a template above.</p>
            </div>
          )}
        </section>
    </ScreenShell>
  );
}
