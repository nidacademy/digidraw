'use client';

import React, { useEffect, useState } from 'react';
import type { JSONContent } from '@tiptap/react';
import { Copy, FileText, Heart, Loader2, Plus, Trash2 } from 'lucide-react';
import DocumentEditor, { SendToBoard } from '@/components/DocumentEditor';
import { documentToBoard } from '@/lib/documentToBoard';
import type { BoardContent } from '@/lib/documentToBoard';
import type { WhiteboardProject } from '@/types/whiteboard';
import { PageHeader, ScreenShell, SearchBar, SectionTitle, techStyles } from '@/components/screens/techUi';
import {
  createDocument,
  deleteDocument,
  duplicateDocument,
  loadDocumentContent,
  toggleDocumentFavorite,
  useDocuments,
  type DocMeta,
} from '@/lib/documents';

interface Props {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  /** For "Send to whiteboard". */
  boards: WhiteboardProject[];
  onSendToBoard: (title: string, content: BoardContent, boardId: string | null) => Promise<void>;
  /** The open document ('' = the list). */
  docId: string;
  onOpenDoc: (id: string) => void;
}

const when = (t: number) => {
  const d = new Date(t);
  const today = new Date();
  return d.toDateString() === today.toDateString()
    ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
};

/** Documents: rich-text pages for notes, research and ideas (lib/documents.ts). */
export default function DocumentsScreen({ isDarkMode, onToggleDarkMode, docId, onOpenDoc, boards, onSendToBoard }: Props) {
  const { docs, loaded, failed } = useDocuments();
  const [query, setQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  // The open document's content, read from IndexedDB once per opening.
  const [opened, setOpened] = useState<{ id: string; content: JSONContent } | null>(null);

  const meta = docs.find(d => d.id === docId);
  useEffect(() => {
    if (!meta) return;
    let live = true;
    loadDocumentContent(meta.id)
      .then(content => live && setOpened({ id: meta.id, content }))
      .catch(e => {
        console.error('Could not open the document:', e);
        if (live) onOpenDoc('');
      });
    return () => {
      live = false;
    };
    // Load once per document, not on every save of its title or preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta?.id]);

  const newDoc = async () => {
    setBusy(true);
    try {
      const d = await createDocument();
      onOpenDoc(d.id);
    } catch (e) {
      console.error('Could not create a document:', e);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (d: DocMeta) => {
    if (!window.confirm(`Delete "${d.title}"? This cannot be undone.`)) return;
    if (d.id === docId) onOpenDoc('');
    await deleteDocument(d.id);
  };

  // An open document.
  if (docId && meta) {
    if (opened?.id !== meta.id) {
      return (
        <div className={`flex-1 h-full flex items-center justify-center ${isDarkMode ? 'bg-night text-zinc-400' : 'bg-cream text-ink-soft'}`}>
          <Loader2 className="w-5 h-5 animate-spin" aria-label="Opening the document" />
        </div>
      );
    }
    return (
      <DocumentEditor
        key={meta.id}
        meta={meta}
        initialContent={opened.content}
        isDarkMode={isDarkMode}
        onToggleDarkMode={onToggleDarkMode}
        boards={boards}
        onSendToBoard={onSendToBoard}
        onBack={() => onOpenDoc('')}
        onToggleFavorite={() => void toggleDocumentFavorite(meta.id)}
        onDelete={() => void remove(meta)}
      />
    );
  }

  const t = techStyles(isDarkMode);
  const q = query.trim().toLowerCase();
  const shown = docs.filter(d => (!favoritesOnly || d.isFavorite) && (!q || d.title.toLowerCase().includes(q) || d.preview.toLowerCase().includes(q)));
  const totalWords = docs.reduce((n, d) => n + (d.words || 0), 0);
  const pill = (on: boolean) =>
    `h-8 px-3 rounded-full border text-[13px] font-medium transition-colors ${
      on ? 'bg-brand-500 border-brand-500 text-white' : `${t.line} ${isDarkMode ? 'text-zinc-300 hover:bg-night-3' : 'text-ink-soft hover:bg-white'}`
    }`;

  return (
    <ScreenShell isDarkMode={isDarkMode}>
      <PageHeader
        isDarkMode={isDarkMode}
        icon={<FileText className="w-5 h-5" />}
        title="Documents"
        subtitle="Write notes, collect research and organise your ideas"
        actions={
          <button onClick={newDoc} disabled={busy || !loaded} className={t.primaryBtn}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            New document
          </button>
        }
        stats={[
          { label: 'Documents', value: String(docs.length) },
          { label: 'Words', value: totalWords.toLocaleString() },
          { label: 'Favorites', value: String(docs.filter(d => d.isFavorite).length) },
        ]}
      />

      {failed && (
        <p className="p-3 rounded-xl border bg-red-500/10 border-red-500/30 text-red-500 text-sm font-semibold">
          This browser blocked reading the documents (IndexedDB is unavailable).
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <div className="flex-1">
          <SearchBar isDarkMode={isDarkMode} value={query} onChange={setQuery} placeholder="Search documents…" />
        </div>
        <div className="flex gap-2">
          <button className={pill(!favoritesOnly)} onClick={() => setFavoritesOnly(false)}>
            All
          </button>
          <button className={pill(favoritesOnly)} onClick={() => setFavoritesOnly(true)}>
            Favorites
          </button>
        </div>
      </div>

      <section>
        <SectionTitle title={favoritesOnly ? 'Favorite documents' : 'All documents'} count={shown.length} isDarkMode={isDarkMode} />
        {!loaded ? (
          <div className={`py-16 flex justify-center ${t.muted}`}>
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : shown.length === 0 ? (
          <div className={`${t.panel} p-10 text-center`}>
            <FileText className="w-8 h-8 mx-auto text-brand-500 mb-3" />
            <p className="font-semibold">{docs.length ? 'No documents match.' : 'No documents yet'}</p>
            {!docs.length && (
              <>
                <p className={`mt-1 text-sm ${t.muted}`}>Start one for meeting notes, research, a lesson plan or a list of ideas.</p>
                <button onClick={newDoc} disabled={busy} className={`${t.primaryBtn} mt-5`}>
                  <Plus className="w-4 h-4" /> New document
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
            {shown.map(d => (
              <div key={d.id} className={`${t.card} flex flex-col`}>
                <button onClick={() => onOpenDoc(d.id)} className="flex-1 text-left p-4 pb-3 focus:outline-none" title={`Open ${d.title}`}>
                  {/* A small page preview */}
                  <div
                    className={`h-28 mb-3 rounded-lg border px-3 py-2.5 overflow-hidden ${
                      isDarkMode ? 'bg-night border-night-line' : 'bg-cream/60 border-sand-line'
                    }`}
                  >
                    <p dir="auto" className={`text-[11.5px] leading-[1.55] line-clamp-5 ${t.muted}`}>
                      {d.preview || <span className="italic opacity-70">Empty document</span>}
                    </p>
                  </div>
                  <p dir="auto" className="font-semibold text-[14.5px] truncate">
                    {d.title}
                  </p>
                  <p className={`mt-0.5 text-xs ${t.faint}`}>
                    {when(d.updatedAt)} · {d.words || 0} {d.words === 1 ? 'word' : 'words'}
                  </p>
                </button>
                <div className="px-4 pb-4">
                  <SendToBoard
                    variant="card"
                    isDarkMode={isDarkMode}
                    boards={boards}
                    onSend={async boardId => onSendToBoard(d.title, await documentToBoard(d.title, await loadDocumentContent(d.id)), boardId)}
                  />
                </div>
                <div className="absolute top-2 right-2 flex gap-1">
                  <button
                    onClick={() => void toggleDocumentFavorite(d.id)}
                    title={d.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    aria-label={d.isFavorite ? `Remove ${d.title} from favorites` : `Add ${d.title} to favorites`}
                    className={`${t.iconBtn} ${isDarkMode ? 'bg-night-2' : 'bg-white'} ${
                      d.isFavorite ? '' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${d.isFavorite ? 'fill-brand-500 text-brand-500' : ''}`} />
                  </button>
                  <button
                    onClick={() => void duplicateDocument(d.id)}
                    title="Duplicate"
                    aria-label={`Duplicate ${d.title}`}
                    className={`${t.iconBtn} ${isDarkMode ? 'bg-night-2' : 'bg-white'} opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => void remove(d)}
                    title="Delete"
                    aria-label={`Delete ${d.title}`}
                    className={`${t.iconBtn} ${isDarkMode ? 'bg-night-2' : 'bg-white'} hover:!text-red-500 opacity-0 group-hover:opacity-100 focus-visible:opacity-100`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </ScreenShell>
  );
}
