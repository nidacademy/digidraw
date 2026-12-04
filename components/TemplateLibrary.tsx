'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, LayoutTemplate, Search, X } from 'lucide-react';
import TemplatePreview from '@/components/TemplatePreview';
import { TEMPLATE_CATEGORIES, TEMPLATES, type BoardTemplate } from '@/lib/templates';

interface Props {
  isDarkMode: boolean;
  onUse: (template: BoardTemplate) => void;
  /** `page`: the Templates screen (big centred hero). `dialog`: inside the editor (compact, inserts into the board). */
  variant?: 'page' | 'dialog';
}

/**
 * Templates Library: search, category pills, a grid of template cards with
 * live previews, and a detail view with a large preview and "Use this template".
 */
export default function TemplateLibrary({ isDarkMode, onUse, variant = 'page' }: Props) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [detail, setDetail] = useState<BoardTemplate | null>(null);
  const isDialog = variant === 'dialog';
  const useLabel = isDialog ? 'Insert into board' : 'Use this template';

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      TEMPLATES.filter(
        t =>
          (category === 'All' || t.category === category) &&
          (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)),
      ),
    [category, q],
  );

  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
  const line = isDarkMode ? 'border-night-line' : 'border-sand-line';

  const pill = (id: string, label: string, count: number) => {
    const active = category === id;
    return (
      <button
        key={id}
        role="tab"
        aria-selected={active}
        onClick={() => setCategory(id)}
        className={`h-9 px-4 inline-flex items-center gap-2 rounded-full border text-[13.5px] font-medium whitespace-nowrap transition-colors ${
          active
            ? 'border-brand-500 bg-brand-500/10 text-brand-500'
            : isDarkMode
              ? 'border-night-line text-zinc-300 hover:border-zinc-500 hover:text-white'
              : 'border-sand-line bg-white text-ink hover:border-ink-soft/40'
        }`}
      >
        {label}
        <span className={`text-[11.5px] tabular-nums ${active ? 'text-brand-400' : muted}`}>{count}</span>
      </button>
    );
  };

  const search = (
    <label
      className={`flex items-center gap-2.5 h-11 px-4 rounded-full border w-full transition-colors focus-within:border-brand-500 ${
        isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'
      }`}
    >
      <Search className={`w-4 h-4 shrink-0 ${muted}`} />
      <input
        type="text"
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder="Search templates: flowchart, fishbone, org chart…"
        aria-label="Search templates"
        className="flex-1 min-w-0 bg-transparent outline-none text-sm placeholder:text-zinc-500"
      />
      {query && (
        <button onClick={() => setQuery('')} aria-label="Clear search" className={`p-0.5 rounded ${muted} hover:text-inherit`}>
          <X className="w-4 h-4" />
        </button>
      )}
    </label>
  );

  return (
    <div className={isDialog ? 'space-y-5' : 'space-y-10'}>
      {/* Hero */}
      {isDialog ? (
        search
      ) : (
        <header className="text-center pt-6 sm:pt-10 space-y-5">
          <span
            className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[12.5px] font-medium ${
              isDarkMode ? 'bg-brand-500/15 text-brand-400' : 'bg-brand-50 text-brand-600'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            {TEMPLATES.length} ready-made boards
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Templates Library</h1>
          <p className={`max-w-2xl mx-auto text-base sm:text-lg leading-relaxed ${muted}`}>
            Start from a ready-made board: diagrams, explainers, software architecture and course pages. Every template is fully
            editable.
          </p>
          <div className="max-w-xl mx-auto pt-1">{search}</div>
        </header>
      )}

      {/* Categories */}
      <div role="tablist" aria-label="Template categories" className={`flex flex-wrap gap-2 ${isDialog ? '' : 'justify-center'}`}>
        {pill('All', 'All templates', TEMPLATES.length)}
        {TEMPLATE_CATEGORIES.map(c => pill(c, c, TEMPLATES.filter(t => t.category === c).length))}
      </div>

      {/* Grid */}
      {shown.length ? (
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-5 ${isDialog ? 'lg:grid-cols-3' : 'lg:grid-cols-3 2xl:grid-cols-4'}`}>
          {shown.map(t => (
            <div
              key={t.title}
              role="button"
              tabIndex={0}
              onClick={() => setDetail(t)}
              onKeyDown={e => e.key === 'Enter' && setDetail(t)}
              className={`group flex flex-col rounded-2xl border p-3 cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                isDarkMode
                  ? 'bg-night-2 border-night-line hover:border-brand-500/60'
                  : 'bg-white border-sand-line hover:border-brand-300 hover:shadow-[0_16px_36px_-20px_rgba(22,23,29,0.35)]'
              }`}
            >
              <TemplatePreview template={t} isDarkMode={isDarkMode} className="h-48" />
              <div className="px-2 pt-4 pb-1 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11.5px] font-medium px-2 py-0.5 rounded-md truncate ${t.thumbnailColor}`}>{t.category}</span>
                  <span className={`text-[11.5px] truncate ${muted}`}>{t.sizeLabel ?? `${t.spec?.nodes.length ?? 0} nodes`}</span>
                </div>
                <h3 className="mt-3 text-[17px] font-semibold tracking-tight leading-snug">{t.title}</h3>
                <p className={`mt-1.5 text-[13.5px] leading-relaxed line-clamp-2 ${muted}`}>{t.description}</p>
                <div className="mt-auto pt-4 flex items-center justify-between">
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      onUse(t);
                    }}
                    className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-brand-500 hover:text-brand-400"
                  >
                    {isDialog ? 'Insert' : 'Use template'}
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </button>
                  <span className={`text-[12.5px] opacity-0 group-hover:opacity-100 transition-opacity ${muted}`}>Preview</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`rounded-2xl border border-dashed py-14 text-center ${line}`}>
          <p className="font-semibold">No templates match “{query.trim()}”.</p>
          <p className={`mt-1 text-[13px] ${muted}`}>Try another word, or pick a category above.</p>
        </div>
      )}

      {detail && (
        <TemplateDetail
          template={detail}
          isDarkMode={isDarkMode}
          useLabel={useLabel}
          onUse={() => {
            onUse(detail);
            setDetail(null);
          }}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  );
}

/** Large preview with the template's description and the main action. */
function TemplateDetail({
  template,
  isDarkMode,
  useLabel,
  onUse,
  onClose,
}: {
  template: BoardTemplate;
  isDarkMode: boolean;
  useLabel: string;
  onUse: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Capture phase, so the editor (or the dialog around us) doesn't also act on Esc.
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 sm:p-8" role="dialog" aria-modal="true" aria-label={template.title}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-6xl max-h-full overflow-y-auto rounded-3xl border shadow-2xl grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] gap-6 lg:gap-10 p-6 sm:p-8 ${
          isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
        }`}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className={`absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center ${
            isDarkMode ? 'hover:bg-night-3 text-zinc-400' : 'hover:bg-cream text-ink-soft'
          }`}
        >
          <X className="w-5 h-5" />
        </button>
        <div className="flex flex-col justify-center order-2 lg:order-1">
          <span className={`self-start text-[12px] font-medium px-2.5 py-1 rounded-md ${template.thumbnailColor}`}>{template.category}</span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-bold tracking-tight leading-tight">{template.title}</h2>
          <p className={`mt-4 text-[15px] leading-relaxed ${muted}`}>{template.description}</p>
          <p className={`mt-3 text-[13px] ${muted}`}>
            {template.sizeLabel ?? `${template.spec?.nodes.length ?? 0} nodes · ${template.spec?.edges.length ?? 0} connections`} · fully
            editable
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <button
              onClick={onUse}
              className="h-12 px-7 inline-flex items-center gap-2 rounded-full bg-brand-500 hover:bg-brand-600 text-white text-[15px] font-semibold transition-colors"
            >
              {useLabel}
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className={`h-12 px-6 rounded-full border text-[15px] font-medium transition-colors ${
                isDarkMode ? 'border-night-line hover:bg-night-3' : 'border-sand-line bg-white hover:bg-cream'
              }`}
            >
              Back
            </button>
          </div>
        </div>
        <TemplatePreview template={template} isDarkMode={isDarkMode} className="order-1 lg:order-2 h-64 sm:h-[26rem]" />
      </div>
    </div>
  );
}
