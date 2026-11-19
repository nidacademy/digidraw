'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { MIME_TYPES, exportToSvg, serializeLibraryAsJSON } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI, LibraryItem } from '@excalidraw/excalidraw/types';
import { ChevronDown, ChevronRight, FileUp, Search, Trash2, X } from 'lucide-react';
import { getLibraryItems, subscribeLibrary } from '@/lib/libraryStore';
import {
  ARCHDRAW_PACK_ID,
  addPack,
  getPacks,
  loadPacks,
  nameFromSource,
  removeItem,
  removePack,
  subscribePacks,
  type LibraryPack,
} from '@/lib/libraryPacks';
import { insertLibraryItem } from '@/lib/libraryInsert';
import { NID_PACK_ID } from '@/lib/nidStyle';

/** Built-in packs first (Nid Academy, then ArchDraw shapes), then installed ones by date. */
const packRank = (p: LibraryPack) => (p.id === NID_PACK_ID ? 0 : p.id === ARCHDRAW_PACK_ID ? 1 : 2);

const COLLAPSED_KEY = 'archdraw_library_collapsed_v1';
const MY_SHAPES = 'my-shapes';

/* ------------------------- item preview tile ------------------------- */

const svgCache = new Map<string, string>();

function ItemTile({
  item,
  isDarkMode,
  onInsert,
  onRemove,
}: {
  item: LibraryItem;
  isDarkMode: boolean;
  onInsert: () => void;
  onRemove?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState(() => svgCache.get(item.id) ?? '');

  // Render the preview only once the tile scrolls into view (packs can have 100+ shapes).
  useEffect(() => {
    if (svg || !ref.current) return;
    let cancelled = false;
    const io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect();
      exportToSvg({
        elements: item.elements,
        appState: { exportBackground: false, viewBackgroundColor: 'transparent' },
        files: null,
        exportPadding: 6,
        skipInliningFonts: true,
      })
        .then((el: SVGSVGElement) => {
          el.removeAttribute('width');
          el.removeAttribute('height');
          el.setAttribute('preserveAspectRatio', 'xMidYMid meet');
          el.setAttribute('style', 'width:100%;height:100%');
          // Excalidraw's SVG export anchors right-aligned Arabic text with "end",
          // which in RTL means the left edge, so it lands outside its box.
          // In RTL "start" is the right edge, which is what right alignment wants.
          el.querySelectorAll('text[direction="rtl"][text-anchor="end"]').forEach(t => {
            if (Number(t.getAttribute('x')) > 0) t.setAttribute('text-anchor', 'start');
          });
          const markup = el.outerHTML;
          svgCache.set(item.id, markup);
          if (!cancelled) setSvg(markup);
        })
        .catch(() => {});
    });
    io.observe(ref.current);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, [item, svg]);

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      draggable
      title={`${item.name ?? 'Shape'} · click to insert, or drag onto the canvas`}
      onClick={onInsert}
      onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onInsert())}
      onDragStart={e => {
        // Excalidraw's canvas accepts this on drop and places the shape under the cursor.
        e.dataTransfer.setData(MIME_TYPES.excalidrawlib, serializeLibraryAsJSON([item]));
        e.dataTransfer.effectAllowed = 'copy';
      }}
      className={`group relative aspect-square rounded-lg border cursor-pointer transition-colors ${
        isDarkMode
          ? 'bg-night/40 border-night-line hover:border-brand-500/70'
          : 'bg-cream border-sand-line hover:border-brand-500/70'
      }`}
    >
      <div
        className="absolute inset-1.5 pointer-events-none"
        style={isDarkMode ? { filter: 'invert(93%) hue-rotate(180deg)' } : undefined}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {onRemove && (
        <button
          onClick={e => {
            e.stopPropagation();
            onRemove();
          }}
          title="Remove from library"
          aria-label="Remove from library"
          className="absolute -top-1.5 -right-1.5 hidden group-hover:flex w-5 h-5 items-center justify-center rounded-full bg-red-600 text-white shadow"
        >
          <X className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------ the tab ------------------------------ */

interface Section {
  id: string;
  title: string;
  subtitle?: string;
  items: LibraryItem[];
  pack?: LibraryPack;
}

export default function ArchLibrary({ api, isDarkMode }: { api: ExcalidrawImperativeAPI | null; isDarkMode: boolean }) {
  const items = useSyncExternalStore(subscribeLibrary, getLibraryItems, getLibraryItems);
  const packs = useSyncExternalStore(subscribePacks, getPacks, getPacks);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || '[]'));
    } catch {
      return new Set();
    }
  });

  useEffect(() => {
    void loadPacks();
  }, []);

  const sections = useMemo<Section[]>(() => {
    const byId = new Map(items.map(i => [i.id, i]));
    const owned = new Set(packs.flatMap(p => p.itemIds));
    const mine = items.filter(i => !owned.has(i.id));
    const list: Section[] = [
      { id: MY_SHAPES, title: 'My shapes', items: mine },
      ...packs
        .slice()
        .sort((a, b) => packRank(a) - packRank(b) || a.addedAt - b.addedAt)
        .map(p => ({
          id: p.id,
          title: p.name,
          subtitle: p.author,
          pack: p,
          items: p.itemIds.map(id => byId.get(id)).filter((i): i is LibraryItem => !!i),
        })),
    ];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list
      .map(s =>
        s.title.toLowerCase().includes(q) ? s : { ...s, items: s.items.filter(i => i.name?.toLowerCase().includes(q)) },
      )
      .filter(s => s.items.length > 0);
  }, [items, packs, query]);

  const toggle = (id: string) => {
    const next = new Set(collapsed);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setCollapsed(next);
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...next]));
    } catch {
      /* ignore */
    }
  };

  const importFile = async (file: File) => {
    if (!api) return;
    setBusy(true);
    setError(null);
    try {
      await addPack(api, { id: `file-${Date.now()}`, name: nameFromSource(file.name) }, file);
    } catch (e) {
      console.error(e);
      setError(`"${file.name}" isn't a valid Excalidraw library file.`);
    } finally {
      setBusy(false);
    }
  };

  const confirmRemovePack = (pack: LibraryPack) => {
    if (!api) return;
    if (window.confirm(`Remove "${pack.name}" and its ${pack.itemIds.length} shapes from your library?`)) {
      void removePack(api, pack.id);
    }
  };

  const muted = isDarkMode ? 'text-zinc-400' : 'text-ink-soft';
  const total = items.length;

  return (
    <div className="h-full flex flex-col" style={{ fontFamily: 'var(--ui-font)' }}>
      <div className="px-3 pt-1 pb-3 space-y-2">
        <div className="flex items-center gap-2">
          <div
            className={`flex-1 flex items-center gap-2 px-2.5 h-8 rounded-lg border ${
              isDarkMode ? 'bg-night/60 border-night-line' : 'bg-cream border-sand-line'
            }`}
          >
            <Search className={`w-3.5 h-3.5 shrink-0 ${muted}`} />
            <input
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={`Search ${total} shapes`}
              aria-label="Search library"
              className="flex-1 min-w-0 bg-transparent text-xs outline-none placeholder:text-ink-soft focus:placeholder:text-brand-500/60"
            />
          </div>
          <button
            onClick={() => fileInput.current?.click()}
            disabled={!api || busy}
            title="Import a .excalidrawlib file"
            aria-label="Import library file"
            className={`h-8 w-8 shrink-0 flex items-center justify-center rounded-lg border disabled:opacity-50 ${
              isDarkMode ? 'border-night-line hover:bg-night-3' : 'border-sand-line hover:bg-cream'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".excalidrawlib,application/json,application/vnd.excalidrawlib+json"
            hidden
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importFile(f);
            }}
          />
        </div>
        {error && <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-[11px]">{error}</div>}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-6 space-y-2">
        {sections.map(section => {
          const isCollapsed = collapsed.has(section.id) && !query;
          const removable = section.pack && section.pack.id !== ARCHDRAW_PACK_ID;
          return (
            <section
              key={section.id}
              className={`rounded-xl border ${isDarkMode ? 'border-night-line bg-night-3/40' : 'border-sand-line bg-paper'}`}
            >
              <header className="flex items-center gap-1 pl-1 pr-1.5 py-1">
                <button
                  onClick={() => toggle(section.id)}
                  className="flex-1 min-w-0 flex items-center gap-1.5 px-1.5 py-1.5 rounded-lg text-left hover:bg-brand-500/10"
                  aria-expanded={!isCollapsed}
                >
                  {isCollapsed ? (
                    <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${muted}`} />
                  ) : (
                    <ChevronDown className={`w-3.5 h-3.5 shrink-0 ${muted}`} />
                  )}
                  <span className="text-[13px] font-semibold truncate">{section.title}</span>
                  <span
                    className={`ml-auto shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isDarkMode ? 'bg-night-3 text-zinc-400' : 'bg-cream text-ink-soft'
                    }`}
                  >
                    {section.items.length}
                  </span>
                </button>
                {removable && (
                  <button
                    onClick={() => confirmRemovePack(section.pack!)}
                    title="Remove this library"
                    aria-label={`Remove ${section.title}`}
                    className={`p-1.5 rounded-lg hover:bg-red-500/10 hover:text-red-500 ${muted}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </header>

              {!isCollapsed && (
                <div className="px-2.5 pb-2.5">
                  {section.subtitle && section.pack?.id !== ARCHDRAW_PACK_ID && (
                    <div className={`text-[10px] -mt-1 mb-2 pl-6 ${muted}`}>by {section.subtitle}</div>
                  )}
                  {section.items.length ? (
                    <div className="grid grid-cols-4 gap-1.5">
                      {section.items.map(item => (
                        <ItemTile
                          key={item.id}
                          item={item}
                          isDarkMode={isDarkMode}
                          onInsert={() => api && insertLibraryItem(api, item)}
                          onRemove={section.id === MY_SHAPES && api ? () => void removeItem(api, item.id) : undefined}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className={`text-[11px] leading-relaxed px-1 ${muted}`}>
                      Select shapes on the canvas, right-click and choose <b>Add to library</b> to save them here.
                    </p>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {query && sections.length === 0 && <p className={`text-xs text-center py-6 ${muted}`}>No shapes match “{query}”.</p>}
      </div>
    </div>
  );
}
