'use client';

import React, { useEffect } from 'react';
import { LayoutTemplate, X } from 'lucide-react';
import TemplateLibrary from '@/components/TemplateLibrary';
import type { BoardTemplate } from '@/lib/templates';

/** The Templates Library inside the editor: picking a template inserts it into the open board. */
export default function TemplateDialog({
  isOpen,
  isDarkMode,
  onClose,
  onInsert,
}: {
  isOpen: boolean;
  isDarkMode: boolean;
  onClose: () => void;
  onInsert: (template: BoardTemplate) => void;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // The template detail view (if open) handles Esc first and stops it.
      e.stopPropagation();
      onClose();
    };
    // Bubble phase on window: runs after the detail view's capture-phase handler.
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label="Templates Library">
      <div className="absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} />
      <div
        className={`relative w-full max-w-6xl h-full max-h-[52rem] flex flex-col rounded-3xl border shadow-2xl overflow-hidden ${
          isDarkMode ? 'bg-night border-night-line text-zinc-100' : 'bg-cream border-sand-line text-ink'
        }`}
        // Keys typed in the search box must not reach Excalidraw's shortcuts.
        onKeyDown={e => e.stopPropagation()}
      >
        <div className={`shrink-0 flex items-center gap-3 px-6 h-16 border-b ${isDarkMode ? 'border-night-line bg-night-2' : 'border-sand-line bg-paper'}`}>
          <span className={`w-9 h-9 rounded-xl flex items-center justify-center text-brand-500 ${isDarkMode ? 'bg-brand-500/15' : 'bg-brand-50'}`}>
            <LayoutTemplate className="w-[18px] h-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight leading-tight">Templates Library</h2>
            <p className={`text-[12.5px] ${isDarkMode ? 'text-zinc-400' : 'text-ink-soft'}`}>Pick a template to add it to this board.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className={`ml-auto w-9 h-9 rounded-full flex items-center justify-center ${
              isDarkMode ? 'hover:bg-night-3 text-zinc-400' : 'hover:bg-cream text-ink-soft'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto p-6">
          <TemplateLibrary
            isDarkMode={isDarkMode}
            variant="dialog"
            onUse={t => {
              onInsert(t);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
