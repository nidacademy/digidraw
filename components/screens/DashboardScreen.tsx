'use client';

import React, { useState } from 'react';
import BoardThumbnail from '@/components/BoardThumbnail';
import BrandMark from '@/components/BrandMark';
import type { WhiteboardProject } from '@/types/whiteboard';
import { TEMPLATES, type BoardTemplate } from '@/lib/templates';
import type { ScreenType } from '@/components/Sidebar';
import { ArrowRight, Clock, Copy, Heart, Plus, Search, Trash2 } from 'lucide-react';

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
  const iconBtn = `p-1.5 rounded-full transition-colors ${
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
      className={`group p-3 rounded-[1.25rem] border cursor-pointer transition-all hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
        isDarkMode
          ? 'bg-night-2 border-night-line hover:border-brand-500/50 hover:shadow-xl hover:shadow-black/40'
          : 'bg-white border-sand-line hover:border-brand-300 hover:shadow-xl hover:shadow-brand-900/10'
      }`}
    >
      <BoardThumbnail project={project} isDarkMode={isDarkMode} />
      <div className="px-1.5 pt-3 pb-1">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-extrabold text-[15px] leading-snug tracking-tight truncate group-hover:text-brand-600 transition-colors">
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
          <span
            className={`text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-1 rounded-full truncate ${
              isDarkMode ? 'bg-night-3 text-zinc-400' : 'bg-cream text-ink-soft'
            }`}
          >
            {project.category || 'Diagram'}
          </span>
          <div className="flex items-center gap-0.5">
            <span
              className={`flex items-center gap-1 text-[11px] mr-1 group-hover:hidden ${
                isDarkMode ? 'text-zinc-500' : 'text-ink-soft'
              }`}
            >
              <Clock className="w-3 h-3" />
              {timeAgo(project.updatedAt)}
            </span>
            <div className="hidden group-hover:flex items-center">
              <button onClick={stop(onDuplicate)} className={iconBtn} title="Duplicate" aria-label="Duplicate">
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={stop(onDelete)}
                className={`${iconBtn} hover:!text-red-500`}
                title="Delete"
                aria-label="Delete"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        <div className={`mt-2 text-[11px] ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
          {count} {count === 1 ? 'element' : 'elements'}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- screen -------------------------------- */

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
  const q = searchQuery.trim().toLowerCase();

  const filtered = projects.filter(
    p => p.title.toLowerCase().includes(q) || (p.category ?? '').toLowerCase().includes(q),
  );
  const recent = [...filtered].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const favorites = projects.filter(p => p.isFavorite);
  const quickStarts = QUICK_STARTS.map(qs => ({ ...qs, template: TEMPLATES.find(t => t.title === qs.title) })).filter(
    (qs): qs is typeof qs & { template: BoardTemplate } => !!qs.template,
  );

  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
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

  return (
    <div className={`flex-1 h-screen overflow-y-auto ${isDarkMode ? 'bg-night text-zinc-100' : 'bg-cream text-ink'}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-10">
        {/* ------------------------------ hero ------------------------------ */}
        <section
          className={`relative overflow-hidden rounded-[2rem] border px-6 py-8 sm:px-10 sm:py-10 ${
            isDarkMode ? 'bg-night-2 border-night-line' : 'bg-paper border-sand-line'
          }`}
        >
          {/* the soft circle from the banner */}
          <div
            aria-hidden
            className={`pointer-events-none absolute -right-40 -top-24 w-[34rem] h-[34rem] rounded-full ${
              isDarkMode ? 'bg-brand-500/[0.07]' : 'bg-sand/60'
            }`}
          />

          <div className="relative flex flex-col md:flex-row md:items-center gap-6 md:gap-9">
            <div
              className={`shrink-0 self-start md:self-center rounded-full p-2 ${
                isDarkMode ? 'bg-brand-500/10' : 'bg-sand/70'
              }`}
            >
              <BrandMark size={96} className="w-16 h-16 md:w-24 md:h-24" />
            </div>

            <div className="min-w-0">
              <p className="text-xs sm:text-[13px] font-extrabold uppercase tracking-[0.14em] text-brand-500">
                Architecture whiteboard
              </p>
              <h1 className="mt-2 text-4xl sm:text-5xl font-black tracking-[-0.03em] leading-[0.95]">
                {greeting()}.
              </h1>
              <p className={`mt-3 text-base sm:text-lg leading-relaxed max-w-xl ${muted}`}>
                Sketch systems, map data flows and present them to your team.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2">
                <button
                  onClick={onCreateNewBoard}
                  className="h-10 px-5 inline-flex items-center gap-2 rounded-full bg-brand-600 hover:bg-brand-700 text-white text-sm font-bold shadow-sm shadow-brand-900/20 transition-colors"
                >
                  <Plus className="w-4 h-4" strokeWidth={2.5} />
                  New whiteboard
                </button>
                {quickStarts.map(qs => (
                  <button
                    key={qs.title}
                    onClick={() => onUseTemplate(qs.template)}
                    title={`Start from the “${qs.title}” template`}
                    className={`h-10 px-4 inline-flex items-center rounded-full text-sm font-bold transition-colors ${
                      isDarkMode
                        ? 'bg-night-3 hover:bg-zinc-800 text-zinc-200'
                        : 'bg-white hover:bg-brand-50 text-ink shadow-[0_1px_2px_rgba(23,24,27,0.06)]'
                    }`}
                  >
                    {qs.label}
                  </button>
                ))}
                <button
                  onClick={() => onNavigate('templates')}
                  className="h-10 px-3 inline-flex items-center gap-1 rounded-full text-sm font-bold text-brand-600 hover:text-brand-700"
                >
                  All templates
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ----------------------------- search ----------------------------- */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label
            className={`flex items-center gap-2.5 h-11 px-4 rounded-full border w-full sm:max-w-sm transition-colors focus-within:border-brand-400 ${
              isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'
            }`}
          >
            <Search className={`w-4 h-4 shrink-0 ${muted}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search whiteboards"
              aria-label="Search whiteboards"
              className="flex-1 min-w-0 bg-transparent outline-none text-sm placeholder:text-ink-soft/70"
            />
          </label>
          <p className={`text-xs ${muted}`}>
            <span className="font-bold">{projects.length}</span> {projects.length === 1 ? 'whiteboard' : 'whiteboards'} ·{' '}
            <span className="font-bold">{favorites.length}</span> favorite{favorites.length === 1 ? '' : 's'}
          </p>
        </div>

        {/* ---------------------------- favorites ---------------------------- */}
        {favorites.length > 0 && !q && (
          <section>
            <SectionTitle eyebrow="Pinned" title="Favorites" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{favorites.map(card)}</div>
          </section>
        )}

        {/* ------------------------------ recent ----------------------------- */}
        <section>
          <SectionTitle
            eyebrow={q ? 'Search' : 'Continue working'}
            title={q ? `Results for “${searchQuery.trim()}”` : 'Recent whiteboards'}
            action={
              <button
                onClick={() => onNavigate('boards')}
                className="text-sm font-bold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
              >
                View all
                <ArrowRight className="w-4 h-4" />
              </button>
            }
          />
          {recent.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{recent.map(card)}</div>
          ) : (
            <div
              className={`rounded-[1.25rem] border border-dashed py-12 text-center ${
                isDarkMode ? 'border-night-line' : 'border-sand'
              }`}
            >
              <p className="font-extrabold">{q ? 'No whiteboards match your search.' : 'No whiteboards yet.'}</p>
              <p className={`text-sm mt-1 ${muted}`}>Start a blank board or pick a template above.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function SectionTitle({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4">
      <div>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-500">{eyebrow}</p>
        <h2 className="text-2xl font-black tracking-[-0.02em] mt-0.5">{title}</h2>
      </div>
      {action}
    </div>
  );
}
