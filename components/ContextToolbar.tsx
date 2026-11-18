'use client';

import React from 'react';
import { WhiteboardElement, FillStyle, StrokeWidth, FontFamily } from '@/types/whiteboard';
import { 
  Trash2, 
  Copy, 
  ArrowUp, 
  ArrowDown, 
  Lock, 
  Unlock 
} from 'lucide-react';

interface ContextToolbarProps {
  selectedElements: WhiteboardElement[];
  onUpdateElement: (id: string, updates: Partial<WhiteboardElement>) => void;
  onDeleteSelected: () => void;
  onDuplicateSelected: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  isDarkMode: boolean;
}

const STROKE_COLORS = ['#000000', '#3b82f6', '#10b981', '#ef4444', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];
const BG_COLORS = ['transparent', '#eff6ff', '#ecfdf5', '#fef2f2', '#fffbeb', '#f5f3ff', '#fdf2f8', '#f8fafc'];

export default function ContextToolbar({
  selectedElements,
  onUpdateElement,
  onDeleteSelected,
  onDuplicateSelected,
  onBringForward,
  onSendBackward,
  isDarkMode,
}: ContextToolbarProps) {
  if (selectedElements.length === 0) return null;

  const first = selectedElements[0];
  const isLocked = first.locked;

  return (
    <div className={`absolute top-20 left-1/2 transform -translate-x-1/2 flex items-center space-x-3 px-4 py-2 rounded-xl border shadow-xl z-20 backdrop-blur-md transition-colors duration-200 ${
      isDarkMode 
        ? 'bg-zinc-900/95 border-zinc-800 text-zinc-200' 
        : 'bg-white/95 border-zinc-200 text-zinc-800'
    }`}>
      {/* Stroke Color */}
      <div className="flex items-center space-x-1">
        <span className="text-xs font-medium text-zinc-400 mr-1">Stroke:</span>
        <div className="flex space-x-1">
          {STROKE_COLORS.slice(0, 5).map((color) => (
            <button
              key={color}
              onClick={() => selectedElements.forEach(el => onUpdateElement(el.id, { strokeColor: color }))}
              className={`w-5 h-5 rounded-full border border-zinc-300 transition-transform hover:scale-110 ${
                first.strokeColor === color ? 'ring-2 ring-indigo-500 scale-110' : ''
              }`}
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>
      </div>

      <div className="h-4 w-[1px] bg-zinc-300 dark:bg-zinc-700" />

      {/* Background Color */}
      <div className="flex items-center space-x-1">
        <span className="text-xs font-medium text-zinc-400 mr-1">Fill:</span>
        <div className="flex space-x-1">
          {BG_COLORS.slice(0, 5).map((color) => (
            <button
              key={color}
              onClick={() => selectedElements.forEach(el => onUpdateElement(el.id, { backgroundColor: color }))}
              className={`w-5 h-5 rounded-full border border-zinc-300 transition-transform hover:scale-110 ${
                first.backgroundColor === color ? 'ring-2 ring-indigo-500 scale-110' : ''
              }`}
              style={{ backgroundColor: color === 'transparent' ? '#ffffff' : color }}
              title={color}
            />
          ))}
        </div>
      </div>

      <div className="h-4 w-[1px] bg-zinc-300 dark:bg-zinc-700" />

      {/* Stroke Width */}
      <div className="flex items-center space-x-1">
        <span className="text-xs font-medium text-zinc-400 mr-1">Width:</span>
        {(['thin', 'bold', 'extra-bold'] as StrokeWidth[]).map((w) => (
          <button
            key={w}
            onClick={() => selectedElements.forEach(el => onUpdateElement(el.id, { strokeWidth: w }))}
            className={`px-2 py-0.5 text-xs rounded font-medium capitalize transition-colors ${
              first.strokeWidth === w
                ? 'bg-indigo-600 text-white'
                : 'hover:bg-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            {w === 'thin' ? 'Thin' : w === 'bold' ? 'Bold' : 'Thick'}
          </button>
        ))}
      </div>

      <div className="h-4 w-[1px] bg-zinc-300 dark:bg-zinc-700" />

      {/* Actions */}
      <div className="flex items-center space-x-1">
        <button
          onClick={onBringForward}
          className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          title="Bring Forward"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <button
          onClick={onSendBackward}
          className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          title="Send Backward"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          onClick={onDuplicateSelected}
          className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          title="Duplicate (Ctrl+D)"
        >
          <Copy className="w-4 h-4" />
        </button>
        <button
          onClick={() => selectedElements.forEach(el => onUpdateElement(el.id, { locked: !isLocked }))}
          className="p-1.5 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
          title={isLocked ? 'Unlock Element' : 'Lock Element'}
        >
          {isLocked ? <Lock className="w-4 h-4 text-amber-500" /> : <Unlock className="w-4 h-4" />}
        </button>
        <button
          onClick={onDeleteSelected}
          className="p-1.5 rounded hover:bg-red-100 dark:hover:bg-red-900/40 text-red-600 transition-colors"
          title="Delete (Del)"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
