'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Search, Sparkles } from 'lucide-react';
import { sanitizeComposition } from '@/lib/composition';
import { composeDiagram, loadTemplateFonts } from '@/lib/composer';
import { previewSvg } from '@/lib/visualize';
import { getVisualTemplate, VISUAL_TEMPLATES } from '@/lib/visualTemplates';
import { TEMPLATE_CATEGORIES, TEMPLATES } from '@/lib/templates';
import { PreviewStage, renderPreview } from '@/components/TemplatePreview';

/**
 * The template gallery of the Generate with AI dialog: every AI style and every
 * library template as a card with a picture, so a template is chosen by its
 * look rather than by a name in a list. Values: "style:<id>" for an AI style,
 * "board:<title>" for a library template the AI fills.
 */

const STYLES = 'AI styles';

/** What every AI-style preview draws: a short flow and a few cards. */
const SAMPLE = sanitizeComposition({
  title: 'How a plant grows',
  arrangement: 'stack',
  sections: [
    {
      id: 's1',
      title: 'From seed to plant',
      icon: '🌱',
      layout: 'flow',
      nodes: [
        { id: 'a', role: 'step', label: 'Seed', icon: '🌰' },
        { id: 'b', role: 'step', label: 'Sprout', icon: '🌱' },
        { id: 'c', role: 'step', label: 'Plant', icon: '🌿' },
      ],
    },
    {
      id: 's2',
      title: 'What it needs',
      icon: '💧',
      layout: 'cards',
      nodes: [
        { id: 'd', role: 'concept', label: 'Sunlight', icon: '☀️' },
        { id: 'e', role: 'concept', label: 'Water', icon: '💧' },
        { id: 'f', role: 'concept', label: 'Soil', icon: '🪴' },
      ],
    },
  ],
  edges: [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'c' },
  ],
});

/** Slide styles draw a long row of frames: preview the first content slide only. */
function oneSlide(elements: ReturnType<typeof composeDiagram>) {
  const frames = elements.filter(e => e.type === 'frame').sort((a, b) => a.y - b.y || a.x - b.x);
  const slide = frames[1] ?? frames[0];
  if (frames.length < 2 || !slide) return elements;
  return elements.filter(e => e.frameId === slide.id);
}

const styleCache = new Map<string, Promise<string>>();
function renderStyle(id: string): Promise<string> {
  let p = styleCache.get(id);
  if (!p) {
    const t = getVisualTemplate(id);
    p = loadTemplateFonts(t, SAMPLE.title).then(() => previewSvg(oneSlide(composeDiagram(SAMPLE, t, false))));
    p.catch(() => styleCache.delete(id));
    styleCache.set(id, p);
  }
  return p;
}

interface Item {
  value: string;
  name: string;
  description: string;
  group: string;
  /** "16:9 slides", "Vertical page"… */
  size?: string;
}

const ITEMS: Item[] = [
  ...VISUAL_TEMPLATES.map(t => ({
    value: `style:${t.id}`,
    name: t.name,
    description: t.description,
    group: STYLES,
    size: t.format === 'slides' ? 'Slides' : t.format === 'page' ? 'Tall page' : 'Board',
  })),
  ...TEMPLATES.map(t => ({
    value: `board:${t.title}`,
    name: t.title,
    description: t.description,
    group: t.category,
    size: t.sizeLabel,
  })),
];

const GROUPS = [STYLES, ...TEMPLATE_CATEGORIES];

function Preview({ value, isDarkMode, className, compact }: { value: string; isDarkMode: boolean; className: string; compact?: boolean }) {
  if (value.startsWith('style:')) {
    const id = value.slice(6);
    return <PreviewStage cacheKey={value} render={() => renderStyle(id)} isDarkMode={isDarkMode} className={className} compact={compact} />;
  }
  const t = TEMPLATES.find(x => `board:${x.title}` === value);
  if (!t) return <div className={`rounded-xl ${isDarkMode ? 'bg-night-3' : 'bg-cream'} ${className}`} />;
  return (
    <PreviewStage cacheKey={value} render={() => renderPreview(t)} isDarkMode={isDarkMode} className={className} compact={compact} sans />
  );
}

/** The chosen template in the dialog: its picture and name; a click opens the gallery. */
export function TemplateChoice({
  value,
  onOpen,
  disabled,
  isDarkMode,
}: {
  value: string;
  onOpen: () => void;
  disabled?: boolean;
  isDarkMode: boolean;
}) {
  const item = ITEMS.find(i => i.value === value) ?? ITEMS[0];
  const isStyle = item.group === STYLES;
  return (
    <button
      type="button"
      id="ai-template"
      onClick={onOpen}
      disabled={disabled}
      className={`group w-full flex items-center gap-3 p-2 pr-3 rounded-xl border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 ${
        isDarkMode ? 'bg-night-3 border-night-line hover:border-brand-500/60' : 'bg-cream border-sand-line hover:border-brand-500/60'
      }`}
    >
      <Preview key={item.value} value={item.value} isDarkMode={isDarkMode} className="w-28 h-[72px] shrink-0" compact />
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold truncate">{item.name}</span>
        <span className="block text-[11px] text-zinc-400 truncate">
          {isStyle
            ? 'AI style · the AI plans the layout'
            : item.group === 'Course'
              ? 'Course · the AI plans the pages, the template draws them'
              : `${item.group} · the AI adapts this template`}
        </span>
      </span>
      <span className="shrink-0 text-xs font-semibold text-brand-600 group-hover:underline">Change</span>
    </button>
  );
}

/** The gallery: category pills, search and a grid of preview cards. */
export default function AiTemplatePicker({
  value,
  onPick,
  onBack,
  isDarkMode,
}: {
  value: string;
  onPick: (value: string) => void;
  onBack: () => void;
  isDarkMode: boolean;
}) {
  const [group, setGroup] = useState(() => ITEMS.find(i => i.value === value)?.group ?? STYLES);
  const [query, setQuery] = useState('');
  const selectedRef = useRef<HTMLButtonElement>(null);

  // Open on the current choice.
  useEffect(() => {
    selectedRef.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => (q ? ITEMS.filter(i => `${i.name} ${i.description} ${i.group}`.toLowerCase().includes(q)) : ITEMS.filter(i => i.group === group)),
    [q, group],
  );

  const pill = (active: boolean) =>
    `shrink-0 px-3 h-8 rounded-full text-xs font-semibold border transition-colors ${
      active
        ? 'bg-brand-600 border-brand-600 text-white'
        : isDarkMode
          ? 'border-night-line text-zinc-300 hover:bg-night-3'
          : 'border-sand-line text-ink-soft hover:bg-cream'
    }`;

  return (
    <div
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onBack();
        }
      }}
    >
      <div className="flex items-center gap-2 mb-4 pr-10">
        <button type="button" onClick={onBack} aria-label="Back" className="p-1.5 rounded-lg hover:bg-brand-500/10 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="min-w-0">
          <h2 className="text-lg font-bold">Choose a template</h2>
          <p className="text-xs text-zinc-400">
            {group === STYLES && !q
              ? 'AI styles set the look; the AI plans the layout from your description.'
              : group === 'Course' && !q
                ? 'Course templates adapt to your subject: the AI plans the pages and their parts, the template sets the look.'
                : 'Library templates keep their look; the AI adapts their lists, columns and pages to your subject.'}
          </p>
        </div>
      </div>

      <div className="relative mb-3">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          autoFocus
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search templates"
          aria-label="Search templates"
          className={`w-full h-10 pl-9 pr-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 ${
            isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-cream border-sand-line text-ink'
          }`}
        />
      </div>

      {!q && (
        <div className="flex flex-wrap gap-1.5 mb-3" role="tablist" aria-label="Template groups">
          {GROUPS.map(g => (
            <button key={g} role="tab" aria-selected={g === group} onClick={() => setGroup(g)} className={pill(g === group)}>
              {g === STYLES && <Sparkles className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />}
              {g}
              <span className="ml-1.5 opacity-70">{ITEMS.filter(i => i.group === g).length}</span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[min(60vh,560px)] overflow-y-auto p-1 -m-1">
        {shown.map(i => {
          const active = i.value === value;
          return (
            <button
              key={i.value}
              ref={active ? selectedRef : undefined}
              type="button"
              onClick={() => onPick(i.value)}
              aria-pressed={active}
              title={i.description}
              className={`relative text-left rounded-2xl border p-2 transition-all focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                active
                  ? 'border-brand-500 ring-2 ring-brand-500/40'
                  : isDarkMode
                    ? 'border-night-line hover:border-brand-500/60'
                    : 'border-sand-line hover:border-brand-500/60'
              }`}
            >
              <Preview value={i.value} isDarkMode={isDarkMode} className="w-full aspect-[4/3]" />
              {active && (
                <span className="absolute top-3.5 right-3.5 w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center shadow">
                  <Check className="w-3.5 h-3.5" />
                </span>
              )}
              <span className="block mt-2 px-1 text-[13px] font-bold leading-tight line-clamp-1">{i.name}</span>
              <span className="block px-1 mt-0.5 text-[11px] text-zinc-400 leading-snug line-clamp-2">
                {q ? `${i.group} · ` : ''}
                {i.description}
              </span>
            </button>
          );
        })}
        {!shown.length && <p className="col-span-full py-10 text-center text-sm text-zinc-400">No template matches “{query}”.</p>}
      </div>
    </div>
  );
}
