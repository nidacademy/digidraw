'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RefreshCw, Sparkles, X, Zap } from 'lucide-react';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { Composition } from '@/lib/composition';
import type { CategoryId } from '@/lib/visualGallery';
import {
  DEFAULT_VISUAL_OPTIONS,
  drawVisual,
  fillFramework,
  kindsIn,
  prepareStyle,
  previewSvg,
  readText,
  suggestKinds,
  VISUAL_CATEGORIES,
  VISUAL_STYLES,
  type Detail,
  type Orientation,
  type VisualKind,
  type VisualOptions,
} from '@/lib/visualize';
import { getVisualTemplate } from '@/lib/visualTemplates';

interface VisualizePanelProps {
  isOpen: boolean;
  /** The selected text (empty: the panel asks for it). */
  text: string;
  onClose: () => void;
  /** The visual's elements, and its kind's name (a drawing title in Documents). */
  onInsert: (elements: ExcalidrawElement[], title?: string) => void;
  isDarkMode: boolean;
  /** Where the picked visual goes, for the wording ("board" by default). */
  target?: 'board' | 'page';
}

/** Style, orientation and detail, remembered per browser. */
const OPTIONS_KEY = 'skairo_visualize_v1';

function loadOptions(): VisualOptions {
  try {
    const raw = JSON.parse(localStorage.getItem(OPTIONS_KEY) || '{}');
    return {
      style: VISUAL_STYLES.includes(raw.style) ? raw.style : DEFAULT_VISUAL_OPTIONS.style,
      orientation: ['auto', 'landscape', 'portrait'].includes(raw.orientation) ? raw.orientation : 'auto',
      detail: raw.detail === 'summary' ? 'summary' : 'detailed',
    };
  } catch {
    return DEFAULT_VISUAL_OPTIONS;
  }
}

type Card = { key: string; kind: VisualKind };
const cardKey = (kind: VisualKind, o: VisualOptions) =>
  kind.source === 'framework' ? kind.id : `${kind.id}|${o.style}|${kind.source === 'layout' ? o.orientation : ''}|${o.detail}`;

/**
 * Visualize: the selected text as ready-made visuals, by category, drawn from
 * a single AI reading of the text. Click one to add it to the board.
 */
export default function VisualizePanel({ isOpen, text, onClose, onInsert, isDarkMode, target = 'board' }: VisualizePanelProps) {
  if (!isOpen) return null;
  return <Panel initialText={text} onClose={onClose} onInsert={onInsert} isDarkMode={isDarkMode} target={target} />;
}

function Panel({
  initialText,
  onClose,
  onInsert,
  isDarkMode,
  target,
}: {
  target: 'board' | 'page';
  initialText: string;
  onClose: () => void;
  onInsert: (elements: ExcalidrawElement[], title?: string) => void;
  isDarkMode: boolean;
}) {
  const [text, setText] = useState(initialText);
  const [comp, setComp] = useState<Composition | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptionsState] = useState<VisualOptions>(loadOptions);
  /** null: the suggestions. */
  const [category, setCategory] = useState<CategoryId | null>(null);
  const [previews, setPreviews] = useState<Map<string, string>>(new Map());
  /** A framework being written by the AI. */
  const [filling, setFilling] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const setOptions = (patch: Partial<VisualOptions>) => {
    const next = { ...options, ...patch };
    setOptionsState(next);
    try {
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(next));
    } catch {
      /* not important */
    }
  };

  const generate = async (source = text) => {
    if (!source.trim()) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setLoading(true);
    setError(null);
    setComp(null);
    setPreviews(new Map());
    setCategory(null);
    try {
      setComp(await readText(source, ctrl.signal));
    } catch (err) {
      if (!ctrl.signal.aborted) setError(err instanceof Error ? err.message : 'Could not read this text.');
    } finally {
      if (!ctrl.signal.aborted) setLoading(false);
    }
  };

  // Opened on a selection: start at once. (A timer, not a flag: React runs
  // effects twice in development and the first run is cancelled.)
  useEffect(() => {
    if (!initialText.trim()) return;
    const timer = setTimeout(() => generate(initialText), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => abort.current?.abort(), []);

  const kinds = !comp ? [] : category ? kindsIn(category, comp) : suggestKinds(comp);
  const cards: Card[] = kinds.map(kind => ({ key: cardKey(kind, options), kind }));

  // Draw the missing pictures one after the other (fonts first).
  const wanted = cards.filter(c => !previews.has(c.key));
  const wantedKey = wanted.map(c => c.key).join(',');
  useEffect(() => {
    if (!comp || !wanted.length) return;
    let cancelled = false;
    (async () => {
      for (const c of wanted) {
        await prepareStyle(options.style, `${comp.title} ${text.slice(0, 80)}`);
        if (cancelled) return;
        let svg = '';
        try {
          svg = await previewSvg(drawVisual(comp, c.kind, options, text));
        } catch {
          svg = '';
        }
        if (cancelled) return;
        setPreviews(prev => new Map(prev).set(c.key, svg));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comp, wantedKey]);

  const insert = async (c: Card) => {
    if (!comp || filling) return;
    setError(null);
    if (c.kind.source === 'framework') {
      // The framework is written about the text by the AI, then inserted.
      const ctrl = new AbortController();
      abort.current = ctrl;
      setFilling(c.kind.id);
      try {
        onInsert(await fillFramework(c.kind.template, text, ctrl.signal), c.kind.label);
        onClose();
      } catch (err) {
        if (!ctrl.signal.aborted) setError(err instanceof Error ? err.message : 'Could not fill this framework.');
      } finally {
        if (!ctrl.signal.aborted) setFilling(null);
      }
      return;
    }
    await prepareStyle(options.style, `${comp.title} ${text.slice(0, 80)}`);
    const elements = drawVisual(comp, c.kind, options, text);
    if (!elements.length) {
      setError('This one could not be drawn. Try another.');
      return;
    }
    onInsert(elements, c.kind.label);
    onClose();
  };

  const surface = isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink';
  const field = isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-cream border-sand-line text-ink';
  const label = 'block text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1.5';
  const chip = (active: boolean) =>
    `px-2.5 h-7 rounded-lg text-xs font-semibold transition-colors ${
      active ? 'bg-brand-600 text-white' : isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'
    }`;
  const counts = new Map(comp ? VISUAL_CATEGORIES.map(cat => [cat.id, kindsIn(cat.id, comp).length]) : []);
  const catName = (id: CategoryId) => VISUAL_CATEGORIES.find(c => c.id === id)?.label ?? id;
  const rtl = /[؀-ۿ]/.test(text);
  const item = (active: boolean) =>
    `w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-lg text-sm ${
      active ? 'bg-brand-500/10 text-brand-600 font-semibold' : 'hover:bg-brand-500/5'
    } disabled:opacity-50`;

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-label="Visualize"
        className={`w-full max-w-6xl h-[calc(100vh-2rem)] max-h-[900px] overflow-hidden rounded-2xl shadow-2xl border flex flex-col ${surface}`}
      >
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-white shadow-md">
            <Zap className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold">Visualize</h2>
            <p className="text-xs text-zinc-400">Your text as ready-made visuals: pick one to add it to the {target}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg hover:bg-brand-500/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid md:grid-cols-[240px_1fr] gap-4 px-5 pb-5">
          {/* Text, categories and options */}
          <div className="min-h-0 overflow-y-auto pr-1 space-y-4">
            <div>
              <label htmlFor="viz-text" className={label}>
                Text
              </label>
              <textarea
                id="viz-text"
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate();
                }}
                rows={4}
                dir={rtl ? 'rtl' : 'auto'}
                placeholder="Paste or type the text to visualize"
                className={`w-full p-2.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none ${field}`}
              />
              <button
                onClick={() => generate()}
                disabled={loading || !text.trim()}
                className="mt-2 w-full h-9 flex items-center justify-center gap-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : comp ? <RefreshCw className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
                {loading ? 'Reading…' : comp ? 'Read again' : 'Visualize'}
              </button>
            </div>

            <div>
              <span className={label}>Style</span>
              <div className={`flex flex-wrap gap-1 p-1 rounded-xl border ${field}`}>
                {VISUAL_STYLES.map(s => (
                  <button key={s} onClick={() => setOptions({ style: s })} className={chip(options.style === s)}>
                    {getVisualTemplate(s).name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className={label}>Categories</span>
              <div className="flex flex-col">
                <button onClick={() => setCategory(null)} disabled={!comp} className={item(category === null)}>
                  <span>
                    <Sparkles className="w-3.5 h-3.5 inline -mt-0.5 mr-1.5" />
                    Suggestions
                  </span>
                </button>
                {VISUAL_CATEGORIES.map(cat => {
                  const n = counts.get(cat.id) ?? 0;
                  return (
                    <button key={cat.id} onClick={() => setCategory(cat.id)} disabled={!comp || !n} className={item(category === cat.id)}>
                      <span>{cat.label}</span>
                      {comp && <span className="text-[11px] text-zinc-400 font-normal">{n}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className={label}>Orientation</span>
              <div className={`flex gap-1 p-1 rounded-xl border ${field}`}>
                {(['auto', 'landscape', 'portrait'] as Orientation[]).map(o => (
                  <button key={o} onClick={() => setOptions({ orientation: o })} className={`flex-1 ${chip(options.orientation === o)}`}>
                    {o === 'auto' ? 'Auto' : o === 'landscape' ? 'Landscape' : 'Portrait'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span className={label}>Detail</span>
              <div className={`flex gap-1 p-1 rounded-xl border ${field}`}>
                {(['summary', 'detailed'] as Detail[]).map(d => (
                  <button key={d} onClick={() => setOptions({ detail: d })} className={`flex-1 ${chip(options.detail === d)}`}>
                    {d === 'summary' ? 'Summary' : 'Detailed'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Visuals */}
          <div className="min-h-0 overflow-y-auto">
            {error && <div className="mb-3 p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-xs">{error}</div>}
            {!comp && !loading && !error && (
              <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center text-sm text-zinc-400 gap-2">
                <Zap className="w-8 h-8 text-brand-500/60" />
                Type or paste some text, then click Visualize.
                <span className="text-xs">Tip: select text on the {target} and click ⚡ Visualize to start from it.</span>
              </div>
            )}
            {loading && (
              <div className="h-full min-h-[320px] flex flex-col items-center justify-center gap-2 text-sm text-zinc-400" role="status">
                <Loader2 className="w-6 h-6 animate-spin text-brand-500" />
                Reading your text and planning the visuals…
              </div>
            )}
            {comp && (
              <>
                <div className="mb-2 text-xs text-zinc-400">
                  {category ? `${catName(category)} · ${cards.length} visuals` : 'Suggested for this text'} · click one to add it
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {cards.map(c => {
                    const svg = previews.get(c.key);
                    const busy = filling === c.kind.id;
                    return (
                      <button
                        key={c.key}
                        onClick={() => insert(c)}
                        disabled={!!filling}
                        className={`group relative text-left rounded-xl border overflow-hidden transition-all hover:ring-2 hover:ring-brand-500 disabled:cursor-wait ${
                          isDarkMode ? 'border-night-line' : 'border-sand-line'
                        }`}
                      >
                        {/* Pictures stay on a light card, as they look on a light board. */}
                        <div className="h-44 bg-white p-2 flex items-center justify-center">
                          {svg === undefined ? (
                            <Loader2 className="w-5 h-5 animate-spin text-zinc-300" />
                          ) : svg ? (
                            <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: svg }} />
                          ) : (
                            <span className="text-xs text-zinc-400">Could not draw this one</span>
                          )}
                        </div>
                        {busy && (
                          <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center gap-2 text-xs text-zinc-600">
                            <Loader2 className="w-5 h-5 animate-spin text-brand-500" />
                            Writing it from your text…
                          </div>
                        )}
                        <div className={`px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${isDarkMode ? 'bg-night-3' : 'bg-cream'}`}>
                          <span className="truncate">{c.kind.label}</span>
                          {c.kind.source === 'framework' ? (
                            <span className="shrink-0 text-[10px] font-semibold text-brand-600">
                              <Sparkles className="w-3 h-3 inline -mt-0.5 mr-0.5" />
                              AI fills it
                            </span>
                          ) : (
                            <span className="shrink-0 text-zinc-400 font-normal">{getVisualTemplate(options.style).name}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
