'use client';

import React from 'react';
import { X, HelpCircle, Command } from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDarkMode: boolean;
}

export default function HelpModal({ isOpen, onClose, isDarkMode }: HelpModalProps) {
  if (!isOpen) return null;

  const shortcuts = [
    { key: 'V', label: 'Selection Tool' },
    { key: 'H', label: 'Hand / Pan Tool' },
    { key: 'P', label: 'Freehand Pencil' },
    { key: 'X', label: 'Eraser Tool' },
    { key: 'R', label: 'Rectangle Shape' },
    { key: 'E', label: 'Ellipse Shape' },
    { key: 'D', label: 'Diamond Shape' },
    { key: 'A', label: 'Arrow Connector' },
    { key: 'L', label: 'Line Connector' },
    { key: 'T', label: 'Text Tool' },
    { key: 'S', label: 'Sticky Note' },
    { key: 'M', label: 'Laser Pointer (Presentation)' },
    { key: 'Ctrl + Z', label: 'Undo' },
    { key: 'Ctrl + Shift + Z', label: 'Redo' },
    { key: 'Del / Backspace', label: 'Delete Selected' },
    { key: 'Space + Drag', label: 'Pan Canvas' },
  ];

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`w-full max-w-lg rounded-2xl shadow-2xl border p-6 relative ${
        isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-800'
      }`}>
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-2.5 mb-6">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Keyboard Shortcuts & Guide</h2>
            <p className="text-xs text-zinc-400">Master ArchDraw Studio for lightning-fast architecture diagrams</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1 mb-6">
          {shortcuts.map((s, i) => (
            <div key={i} className={`flex items-center justify-between p-2.5 rounded-xl border ${
              isDarkMode ? 'bg-zinc-800/40 border-zinc-700/60' : 'bg-zinc-50 border-zinc-200'
            }`}>
              <span className="text-xs text-zinc-400">{s.label}</span>
              <kbd className={`px-2 py-1 text-xs font-mono font-semibold rounded shadow-sm border ${
                isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-200' : 'bg-white border-zinc-300 text-zinc-800'
              }`}>
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow transition-all"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
