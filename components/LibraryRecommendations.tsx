'use client';

import React, { useState } from 'react';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { Check, ExternalLink, Loader2, Plus } from 'lucide-react';
import {
  LIBRARY_CATALOG_URL,
  RECOMMENDED_LIBRARIES,
  libraryFileUrl,
  type RecommendedLibrary,
} from '@/lib/recommendedLibraries';

const INSTALLED_KEY = 'archdraw_installed_libraries_v1';

function readInstalled(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(INSTALLED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function writeInstalled(set: Set<string>) {
  try {
    localStorage.setItem(INSTALLED_KEY, JSON.stringify([...set]));
  } catch {
    /* ignore */
  }
}

/** URL of the catalog that sends "Add to library" back to this app (see useHandleLibrary). */
export function libraryBrowseUrl(api: ExcalidrawImperativeAPI, theme: 'light' | 'dark') {
  const referrer = encodeURIComponent(window.location.origin + window.location.pathname);
  return `${LIBRARY_CATALOG_URL}?target=_self&referrer=${referrer}&useHash=true&token=${api.id}&theme=${theme}&version=2`;
}

interface Props {
  api: ExcalidrawImperativeAPI | null;
  isDarkMode: boolean;
  /** Called before leaving the page for the catalog, so pending edits are saved. */
  onBeforeBrowse: () => void;
}

/** "Recommended" tab of the Library sidebar: one-click install of curated community libraries. */
export default function LibraryRecommendations({ api, isDarkMode, onBeforeBrowse }: Props) {
  const [installed, setInstalled] = useState<Set<string>>(readInstalled);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const add = async (lib: RecommendedLibrary) => {
    if (!api || busy) return;
    setBusy(lib.source);
    setError(null);
    try {
      const res = await fetch(libraryFileUrl(lib.source));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await api.updateLibrary({
        libraryItems: await res.blob(),
        merge: true,
        defaultStatus: 'published',
        openLibraryMenu: true, // jump to the Library tab so the new shapes are visible
      });
      const next = new Set(installed).add(lib.source);
      setInstalled(next);
      writeInstalled(next);
    } catch (e) {
      console.error('Failed to add library', e);
      setError(`Couldn't add "${lib.name}". Check your connection and try again.`);
    } finally {
      setBusy(null);
    }
  };

  const browseAll = () => {
    if (!api) return;
    onBeforeBrowse();
    window.location.href = libraryBrowseUrl(api, isDarkMode ? 'dark' : 'light');
  };

  const muted = isDarkMode ? 'text-zinc-400' : 'text-zinc-500';
  const card = isDarkMode ? 'bg-zinc-800/60 hover:bg-zinc-800' : 'bg-zinc-50 hover:bg-zinc-100';

  return (
    <div className="h-full overflow-y-auto px-3 pb-6 pt-1" style={{ fontFamily: 'var(--ui-font)' }}>
      <p className={`text-xs leading-relaxed mb-3 ${muted}`}>
        Shape packs from the Excalidraw community. Added shapes appear in the Library tab and are saved in this
        browser.
      </p>

      {error && (
        <div className="mb-3 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs">{error}</div>
      )}

      {RECOMMENDED_LIBRARIES.map(group => (
        <section key={group.title} className="mb-5">
          <h4 className={`text-[10px] font-bold uppercase tracking-[0.08em] mb-2 ${muted}`}>{group.title}</h4>
          <ul className="space-y-1.5">
            {group.libraries.map(lib => {
              const isInstalled = installed.has(lib.source);
              const isBusy = busy === lib.source;
              return (
                <li key={lib.source} className={`flex items-start gap-2.5 p-2.5 rounded-xl transition-colors ${card}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold leading-tight truncate" title={lib.name}>
                      {lib.name}
                    </div>
                    <div className={`text-[11px] leading-snug mt-0.5 line-clamp-2 ${muted}`} title={lib.description}>
                      {lib.description}
                    </div>
                    <div className={`text-[10px] mt-1 ${muted}`}>
                      {lib.items} shapes · {lib.sizeKb >= 1024 ? `${(lib.sizeKb / 1024).toFixed(1)} MB` : `${lib.sizeKb} KB`} · {lib.author}
                    </div>
                  </div>
                  <button
                    onClick={() => add(lib)}
                    disabled={!api || !!busy}
                    title={isInstalled ? 'Add again (merges, skips duplicates)' : 'Add to library'}
                    aria-label={`Add ${lib.name}`}
                    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center transition-colors disabled:opacity-50 ${
                      isInstalled
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isInstalled ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <button
        onClick={browseAll}
        disabled={!api}
        className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
          isDarkMode ? 'border-zinc-700 hover:bg-zinc-800' : 'border-zinc-200 hover:bg-zinc-100'
        }`}
      >
        <ExternalLink className="w-3.5 h-3.5" />
        Browse all 230+ community libraries
      </button>
      <p className={`text-[10px] text-center mt-2 ${muted}`}>
        Click &ldquo;Add to Excalidraw&rdquo; on any library and it comes back here.
      </p>
    </div>
  );
}
