'use client';

import BoardThumbnail from '@/components/BoardThumbnail';
import React, { useState } from 'react';
import { WhiteboardProject } from '@/types/whiteboard';
import { Check, Clock, Copy, Download, Edit3, FolderKanban, Heart, Loader2, Plus, Terminal, Trash2 } from 'lucide-react';
import { CornerMarks, Notice, PageHeader, ScreenShell, SearchBar, SectionTitle, slugify, techStyles } from '@/components/screens/techUi';
import { exportBackup, exportBoard } from '@/lib/boardExport';

interface MyWhiteboardsScreenProps {
  projects: WhiteboardProject[];
  onOpenBoard: (id: string) => void;
  onCreateNewBoard: () => void;
  onToggleFavorite: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onDuplicateBoard: (id: string) => void;
  onRenameBoard: (id: string, newTitle: string) => void;
  isDarkMode: boolean;
  title?: string;
  subtitle?: string;
  emptyText?: string;
}

export default function MyWhiteboardsScreen({
  projects,
  onOpenBoard,
  onCreateNewBoard,
  onToggleFavorite,
  onDeleteBoard,
  onDuplicateBoard,
  onRenameBoard,
  isDarkMode,
  title = 'My Whiteboards',
  subtitle = 'All your boards, saved in this browser',
  emptyText = 'No whiteboards yet. Create one to get started.',
}: MyWhiteboardsScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  /** 'all' or a board id while its export runs. */
  const [exporting, setExporting] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const flash = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 4000);
  };

  /** One board as a .excalidraw file. */
  const handleExportOne = async (proj: WhiteboardProject) => {
    setExporting(proj.id);
    try {
      await exportBoard(proj);
      flash(true, `Exported “${proj.title}”.`);
    } catch (e) {
      console.error('Board export failed:', e);
      flash(false, 'Could not export this board.');
    } finally {
      setExporting(null);
    }
  };

  const filteredProjects = projects.filter(p => 
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );
  const filtered = filteredProjects.length < projects.length;

  /** The boards shown (all, or the search results) in one backup file that Settings can restore. */
  const handleExportAll = async () => {
    if (!filteredProjects.length) return;
    setExporting('all');
    try {
      const day = new Date().toISOString().split('T')[0];
      const n = await exportBackup(filteredProjects, `skairo-${filtered ? 'boards' : 'backup'}-${day}.json`);
      const count = `${filteredProjects.length} ${filteredProjects.length === 1 ? 'board' : 'boards'}`;
      flash(true, `Exported ${count}${n ? ` and ${n} images` : ''}.`);
    } catch (e) {
      console.error('Export failed:', e);
      flash(false, 'Could not export the boards.');
    } finally {
      setExporting(null);
    }
  };

  const t = techStyles(isDarkMode);
  const isFavorites = title.toLowerCase().includes('favorite');
  const elementCount = filteredProjects.reduce((n, p) => n + p.elements.length, 0);
  const startRename = (proj: WhiteboardProject) => {
    setEditingId(proj.id);
    setEditTitle(proj.title);
  };
  const commitRename = (id: string) => {
    if (editTitle.trim()) onRenameBoard(id, editTitle.trim());
    setEditingId(null);
  };
  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  return (
    <ScreenShell isDarkMode={isDarkMode}>
      <PageHeader
        isDarkMode={isDarkMode}
        icon={isFavorites ? <Heart className="w-5 h-5" /> : <FolderKanban className="w-5 h-5" />}
        path={`~/skairo/${slugify(title)}`}
        status="local · saved in browser"
        eyebrow={isFavorites ? 'pinned_boards' : 'workspace'}
        title={title}
        subtitle={subtitle}
        actions={
          <>
            <button
              onClick={handleExportAll}
              disabled={!filteredProjects.length || exporting !== null}
              title={filtered ? 'Download the boards shown in one backup file' : 'Download all boards in one backup file (Settings → Restore reads it back)'}
              className={t.secondaryBtn}
            >
              {exporting === 'all' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {filtered ? `Export ${filteredProjects.length} shown` : 'Export all'}
            </button>
            <button onClick={onCreateNewBoard} className={t.primaryBtn}>
              <Plus className="w-4 h-4" strokeWidth={2.5} />
              New whiteboard
            </button>
          </>
        }
        stats={[
          { label: 'showing', value: `${filteredProjects.length}/${projects.length}` },
          { label: 'elements', value: elementCount.toLocaleString() },
        ]}
      />

      {notice && <Notice ok={notice.ok}>{notice.text}</Notice>}

      <SearchBar isDarkMode={isDarkMode} value={searchQuery} onChange={setSearchQuery} placeholder="Search whiteboards, categories…" />

      {filteredProjects.length === 0 ? (
        <div className={`rounded-xl border border-dashed py-12 text-center ${isDarkMode ? 'border-night-line bg-night-2/60' : 'border-sand bg-paper/70'}`}>
          <Terminal className={`w-6 h-6 mx-auto mb-3 ${t.muted}`} />
          <p className="font-extrabold">{searchQuery ? 'No whiteboards match your search.' : emptyText}</p>
          {!searchQuery && (
            <p className={`font-mono text-xs mt-1.5 ${t.muted}`}>
              <span className="text-brand-500">$</span> new --whiteboard
            </p>
          )}
        </div>
      ) : (
        <section>
          <SectionTitle
            index="01"
            eyebrow={searchQuery ? 'search' : 'all_boards'}
            title={searchQuery ? `Results for “${searchQuery.trim()}”` : 'Boards'}
            count={filteredProjects.length}
            isDarkMode={isDarkMode}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProjects.map(proj => (
              <div
                key={proj.id}
                role="button"
                tabIndex={0}
                onClick={() => editingId !== proj.id && onOpenBoard(proj.id)}
                onKeyDown={e => e.key === 'Enter' && editingId !== proj.id && onOpenBoard(proj.id)}
                className={`${t.card} p-2.5 cursor-pointer flex flex-col`}
              >
                <CornerMarks />
                <div className={`rounded-lg overflow-hidden border ${isDarkMode ? 'border-night-line' : 'border-sand-line/70'}`}>
                  <BoardThumbnail project={proj} isDarkMode={isDarkMode} />
                </div>

                <div className="px-1.5 pt-3 pb-1 flex-1 flex flex-col">
                  {editingId === proj.id ? (
                    <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') commitRename(proj.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        autoFocus
                        aria-label="Board name"
                        className={`${t.field} flex-1 min-w-0 h-8 font-bold`}
                      />
                      <button onClick={() => commitRename(proj.id)} className="p-1.5 rounded-md bg-brand-600 hover:bg-brand-500 text-white" aria-label="Save name">
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-extrabold text-[15px] leading-snug tracking-tight truncate group-hover:text-brand-500 transition-colors">
                        {proj.title}
                      </h3>
                      <button
                        onClick={stop(() => onToggleFavorite(proj.id))}
                        className={`${t.iconBtn} -mt-1 -mr-1 ${proj.isFavorite ? '!text-brand-500' : 'opacity-0 group-hover:opacity-100 focus:opacity-100'}`}
                        title={proj.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                        aria-label={proj.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      >
                        <Heart className={`w-4 h-4 ${proj.isFavorite ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <span className={t.tag}>{slugify(proj.category || 'architecture')}</span>
                    <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                      <button onClick={stop(() => startRename(proj))} className={t.iconBtn} title="Rename" aria-label={`Rename ${proj.title}`}>
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={stop(() => handleExportOne(proj))}
                        disabled={exporting !== null}
                        className={`${t.iconBtn} hover:!text-brand-500`}
                        title="Export this board (.excalidraw)"
                        aria-label={`Export ${proj.title}`}
                      >
                        {exporting === proj.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      </button>
                      <button onClick={stop(() => onDuplicateBoard(proj.id))} className={t.iconBtn} title="Duplicate" aria-label={`Duplicate ${proj.title}`}>
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={stop(() => onDeleteBoard(proj.id))} className={`${t.iconBtn} hover:!text-red-500`} title="Delete" aria-label={`Delete ${proj.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className={`mt-auto pt-3 flex items-center justify-between font-mono text-[11px] ${t.faint}`}>
                    <span>
                      <span className="text-brand-500">{proj.elements.length}</span> {proj.elements.length === 1 ? 'element' : 'elements'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(proj.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </ScreenShell>
  );
}
