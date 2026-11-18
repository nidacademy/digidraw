'use client';

import BoardThumbnail from '@/components/BoardThumbnail';
import React, { useState } from 'react';
import { WhiteboardProject } from '@/types/whiteboard';
import { 
  FolderKanban, 
  Search, 
  Plus, 
  Heart, 
  Copy, 
  Trash2, 
  Edit3, 
  Clock, 
  ArrowRight,
  Check
} from 'lucide-react';

interface MyWhiteboardsScreenProps {
  projects: WhiteboardProject[];
  onOpenBoard: (id: string) => void;
  onCreateNewBoard: () => void;
  onToggleFavorite: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onDuplicateBoard: (id: string) => void;
  onRenameBoard: (id: string, newTitle: string) => void;
  isDarkMode: boolean;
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
}: MyWhiteboardsScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');

  const filteredProjects = projects.filter(p => 
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className={`flex-1 h-screen overflow-y-auto p-8 select-none ${
      isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50/50 text-zinc-900'
    }`}>
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">My Whiteboards</h1>
              <p className="text-xs text-zinc-400">All local whiteboards and architecture diagrams</p>
            </div>
          </div>

          <button
            onClick={onCreateNewBoard}
            className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all transform hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            <span>New Whiteboard</span>
          </button>
        </div>

        {/* Search & Stats */}
        <div className="flex items-center justify-between gap-4">
          <div className={`flex-1 flex items-center px-4 py-2.5 rounded-xl border max-w-md ${
            isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-800'
          }`}>
            <Search className="w-4 h-4 text-zinc-400 mr-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search whiteboards..."
              className="bg-transparent border-none focus:outline-none text-xs w-full"
            />
          </div>

          <div className="text-xs text-zinc-400">
            Showing {filteredProjects.length} of {projects.length} boards
          </div>
        </div>

        {/* Boards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
          {filteredProjects.map((proj) => (
            <div
              key={proj.id}
              onClick={() => onOpenBoard(proj.id)}
              className={`group p-5 rounded-2xl border cursor-pointer transition-all hover:shadow-xl flex flex-col justify-between ${
                isDarkMode 
                  ? 'bg-zinc-900/90 border-zinc-800 hover:border-indigo-500/50' 
                  : 'bg-white border-zinc-200 hover:border-indigo-500/50'
              }`}
            >
              <BoardThumbnail project={proj} isDarkMode={isDarkMode} className="mb-3" />
              <div>
                <div className="flex items-start justify-between mb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-500">
                    {proj.category || 'Architecture'}
                  </span>
                  <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(proj.id);
                      }}
                      className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 hover:text-rose-500 transition-colors"
                      title="Favorite"
                    >
                      <Heart className={`w-3.5 h-3.5 ${proj.isFavorite ? 'text-rose-500 fill-rose-500' : ''}`} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingId(proj.id);
                        setEditTitle(proj.title);
                      }}
                      className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 transition-colors"
                      title="Rename"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateBoard(proj.id);
                      }}
                      className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 transition-colors"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBoard(proj.id);
                      }}
                      className="p-1.5 rounded hover:bg-red-500/20 text-red-500 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {editingId === proj.id ? (
                  <div className="flex items-center space-x-2 my-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      autoFocus
                      className={`flex-1 px-2.5 py-1 rounded border text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-100' : 'bg-zinc-50 border-zinc-300 text-zinc-800'
                      }`}
                    />
                    <button
                      onClick={() => {
                        if (editTitle.trim()) onRenameBoard(proj.id, editTitle.trim());
                        setEditingId(null);
                      }}
                      className="p-1 bg-indigo-600 text-white rounded hover:bg-indigo-500"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <h3 className="font-bold text-base mb-1 group-hover:text-indigo-500 transition-colors truncate">
                    {proj.title}
                  </h3>
                )}
              </div>

              <div className="flex items-center justify-between text-xs text-zinc-400 pt-4 border-t border-inherit mt-4">
                <span>{proj.elements.length} {proj.elements.length === 1 ? 'element' : 'elements'}</span>
                <span className="flex items-center space-x-1">
                  <Clock className="w-3 h-3" />
                  <span>{new Date(proj.updatedAt).toLocaleDateString()}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
