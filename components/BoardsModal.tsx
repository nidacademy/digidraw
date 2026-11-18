'use client';

import React, { useState } from 'react';
import { X, Plus, Trash2, FolderKanban, Calendar, ArrowRight } from 'lucide-react';
import { WhiteboardProject } from '@/types/whiteboard';

interface BoardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  projects: WhiteboardProject[];
  currentBoardId: string;
  onSwitchBoard: (id: string) => void;
  onCreateBoard: (title: string) => void;
  onDeleteBoard: (id: string) => void;
  isDarkMode: boolean;
}

export default function BoardsModal({
  isOpen,
  onClose,
  projects,
  currentBoardId,
  onSwitchBoard,
  onCreateBoard,
  onDeleteBoard,
  isDarkMode,
}: BoardsModalProps) {
  const [newTitle, setNewTitle] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  if (!isOpen) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateBoard(newTitle.trim());
    setNewTitle('');
    setIsCreating(false);
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`w-full max-w-xl rounded-2xl shadow-2xl border p-6 relative ${
        isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-800'
      }`}>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
              <FolderKanban className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Whiteboard Projects</h2>
              <p className="text-xs text-zinc-400">Manage your system architecture diagrams and whiteboards</p>
            </div>
          </div>

          <button
            onClick={() => setIsCreating(true)}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>New Board</span>
          </button>
        </div>

        {isCreating && (
          <form onSubmit={handleCreate} className={`p-4 rounded-xl border mb-4 flex items-center space-x-3 ${
            isDarkMode ? 'bg-zinc-800/60 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
          }`}>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Board title (e.g. Payment Gateway Architecture)..."
              autoFocus
              className={`flex-1 px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                isDarkMode ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-white border-zinc-300 text-zinc-800'
              }`}
            />
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow"
            >
              Create
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="px-3 py-2 text-xs text-zinc-400 hover:text-zinc-200"
            >
              Cancel
            </button>
          </form>
        )}

        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {projects.map((proj) => {
            const isActive = proj.id === currentBoardId;
            return (
              <div
                key={proj.id}
                onClick={() => {
                  onSwitchBoard(proj.id);
                  onClose();
                }}
                className={`group flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-50/10 ring-1 ring-indigo-600'
                    : isDarkMode ? 'border-zinc-800 hover:bg-zinc-800/60' : 'border-zinc-200 hover:bg-zinc-50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${
                    isActive ? 'bg-indigo-600 text-white' : isDarkMode ? 'bg-zinc-800 text-zinc-400' : 'bg-zinc-200 text-zinc-600'
                  }`}>
                    {proj.title.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{proj.title}</h3>
                    <div className="flex items-center space-x-2 text-[11px] text-zinc-400">
                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3 h-3" />
                        <span>{new Date(proj.updatedAt).toLocaleDateString()}</span>
                      </span>
                      <span>•</span>
                      <span>{proj.elements.length} elements</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  {isActive ? (
                    <span className="text-xs font-medium text-indigo-500 bg-indigo-500/10 px-2.5 py-1 rounded-full">
                      Active
                    </span>
                  ) : (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBoard(proj.id);
                      }}
                      className="p-1.5 rounded-lg opacity-0 group-hover:opacity-100 hover:bg-red-500/20 text-red-500 transition-all"
                      title="Delete Board"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                  <ArrowRight className="w-4 h-4 opacity-40 group-hover:opacity-100 transition-opacity" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
