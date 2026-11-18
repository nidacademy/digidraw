'use client';

import BoardThumbnail from '@/components/BoardThumbnail';
import React, { useState } from 'react';
import { WhiteboardProject } from '@/types/whiteboard';
import { 
  Plus, 
  Search, 
  Heart, 
  FolderKanban, 
  Sparkles, 
  ArrowRight, 
  Clock, 
  Trash2, 
  Copy, 
  LayoutTemplate,
  Presentation
} from 'lucide-react';

interface DashboardScreenProps {
  projects: WhiteboardProject[];
  onOpenBoard: (id: string) => void;
  onCreateNewBoard: () => void;
  onToggleFavorite: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onDuplicateBoard: (id: string) => void;
  onNavigate: (screen: any) => void;
  isDarkMode: boolean;
}

export default function DashboardScreen({
  projects,
  onOpenBoard,
  onCreateNewBoard,
  onToggleFavorite,
  onDeleteBoard,
  onDuplicateBoard,
  onNavigate,
  isDarkMode,
}: DashboardScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProjects = projects.filter(p => 
    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const recentProjects = [...filteredProjects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 6);
  const favoriteProjects = projects.filter(p => p.isFavorite);

  return (
    <div className={`flex-1 h-screen overflow-y-auto p-8 select-none ${
      isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50/50 text-zinc-900'
    }`}>
      {/* Top Banner / Welcome */}
      <div className="max-w-6xl mx-auto mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight mb-1">Welcome back, Architect 👋</h1>
          <p className="text-sm text-zinc-400">Design system architectures and explain technical workflows to your team.</p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => onNavigate('templates')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
              isDarkMode ? 'border-zinc-800 hover:bg-zinc-900 text-zinc-300' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
            }`}
          >
            <LayoutTemplate className="w-4 h-4 text-indigo-500" />
            <span>Explore Templates</span>
          </button>

          <button
            onClick={onCreateNewBoard}
            className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-indigo-600/25 transition-all transform hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            <span>New Whiteboard</span>
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto space-y-8">
        {/* Search & Quick Filter */}
        <div className="flex items-center justify-between gap-4">
          <div className={`flex-1 flex items-center px-4 py-2.5 rounded-xl border max-w-md ${
            isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-800'
          }`}>
            <Search className="w-4 h-4 text-zinc-400 mr-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search whiteboards by name or category..."
              className="bg-transparent border-none focus:outline-none text-xs w-full"
            />
          </div>

          <div className="text-xs text-zinc-400 hidden sm:block">
            {projects.length} total whiteboards saved locally
          </div>
        </div>

        {/* Favorites Section */}
        {favoriteProjects.length > 0 && !searchQuery && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold flex items-center space-x-2">
                <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                <span>Pinned & Favorites</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {favoriteProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => onOpenBoard(proj.id)}
                  className={`group p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-xl ${
                    isDarkMode 
                      ? 'bg-zinc-900/90 border-zinc-800 hover:border-indigo-500/50' 
                      : 'bg-white border-zinc-200 hover:border-indigo-500/50'
                  }`}
                >
                  <BoardThumbnail project={proj} isDarkMode={isDarkMode} className="mb-3" />
                  <div className="flex items-start justify-between mb-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-500">
                      {proj.category || 'Architecture'}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(proj.id);
                      }}
                      className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors"
                    >
                      <Heart className="w-4 h-4 fill-rose-500" />
                    </button>
                  </div>
                  <h3 className="font-bold text-sm mb-1 group-hover:text-indigo-500 transition-colors truncate">
                    {proj.title}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-zinc-400 mt-4">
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
        )}

        {/* Recent Whiteboards */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold flex items-center space-x-2">
              <FolderKanban className="w-4 h-4 text-indigo-500" />
              <span>Recently Modified</span>
            </h2>
            <button
              onClick={() => onNavigate('boards')}
              className="text-xs font-semibold text-indigo-500 hover:underline flex items-center space-x-1"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {recentProjects.map((proj) => (
              <div
                key={proj.id}
                onClick={() => onOpenBoard(proj.id)}
                className={`group p-4 rounded-2xl border cursor-pointer transition-all hover:shadow-xl ${
                  isDarkMode 
                    ? 'bg-zinc-900/90 border-zinc-800 hover:border-indigo-500/50' 
                    : 'bg-white border-zinc-200 hover:border-indigo-500/50'
                }`}
              >
                <BoardThumbnail project={proj} isDarkMode={isDarkMode} className="mb-3" />
                <div className="flex items-start justify-between mb-3">
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full bg-zinc-500/10 text-zinc-400">
                    {proj.category || 'Diagram'}
                  </span>
                  <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(proj.id);
                      }}
                      className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 hover:text-rose-500 transition-colors"
                      title="Favorite"
                    >
                      <Heart className={`w-3.5 h-3.5 ${proj.isFavorite ? 'text-rose-500 fill-rose-500' : ''}`} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateBoard(proj.id);
                      }}
                      className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-400 transition-colors"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBoard(proj.id);
                      }}
                      className="p-1 rounded hover:bg-red-500/20 text-red-500 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <h3 className="font-bold text-sm mb-1 group-hover:text-indigo-500 transition-colors truncate">
                  {proj.title}
                </h3>
                <div className="flex items-center justify-between text-xs text-zinc-400 mt-4">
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
    </div>
  );
}
