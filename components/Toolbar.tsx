'use client';

import React from 'react';
import { ToolType } from '@/types/whiteboard';
import { 
  Pencil, 
  LayoutTemplate, 
  StickyNote, 
  Type, 
  Shapes, 
  ChevronsDown,
  Undo2, 
  Redo2 
} from 'lucide-react';

export interface ToolConfig {
  type: ToolType;
  label: string;
  enabled: boolean;
}

interface ToolbarProps {
  currentTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  toolConfigs: ToolConfig[];
  onOpenCustomize: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isDarkMode: boolean;
}

export default function Toolbar({ 
  currentTool, 
  onSelectTool, 
  toolConfigs, 
  onOpenCustomize, 
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isDarkMode 
}: ToolbarProps) {
  return (
    <div className="absolute left-4 top-20 flex flex-col space-y-2 z-20">
      {/* Compact Miro Primary Tool Palette */}
      <div className={`flex flex-col p-1.5 rounded-3xl border shadow-2xl backdrop-blur-md transition-colors duration-200 ${
        isDarkMode 
          ? 'bg-zinc-900/95 border-zinc-800 text-zinc-200' 
          : 'bg-white/95 border-zinc-200/80 text-zinc-700'
      }`}>
        <div className="flex flex-col space-y-1">
          {/* Pen / Freehand Tool */}
          <button
            onClick={() => onSelectTool('pencil')}
            className={`relative p-3 rounded-2xl flex items-center justify-center transition-all group ${
              currentTool === 'pencil'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm'
                : isDarkMode
                ? 'hover:bg-zinc-800/80 text-zinc-300'
                : 'hover:bg-zinc-100 text-zinc-700'
            }`}
            title="Freehand Pen"
          >
            <Pencil className="w-5 h-5" />
            <span className="absolute left-full ml-2 px-2 py-1 bg-zinc-900 text-white text-[11px] rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-30">
              Freehand Pen
            </span>
          </button>

          {/* Frame / Layout Tool */}
          <button
            onClick={() => onSelectTool('selection')}
            className={`relative p-3 rounded-2xl flex items-center justify-center transition-all group ${
              currentTool === 'selection'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm'
                : isDarkMode
                ? 'hover:bg-zinc-800/80 text-zinc-300'
                : 'hover:bg-zinc-100 text-zinc-700'
            }`}
            title="Frame / Selection"
          >
            <LayoutTemplate className="w-5 h-5" />
            <span className="absolute left-full ml-2 px-2 py-1 bg-zinc-900 text-white text-[11px] rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-30">
              Frame / Selection
            </span>
          </button>

          {/* Sticky Note Tool */}
          <button
            onClick={() => onSelectTool('sticky')}
            className={`relative p-3 rounded-2xl flex items-center justify-center transition-all group ${
              currentTool === 'sticky'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm'
                : isDarkMode
                ? 'hover:bg-zinc-800/80 text-zinc-300'
                : 'hover:bg-zinc-100 text-zinc-700'
            }`}
            title="Sticky Note"
          >
            <StickyNote className="w-5 h-5" />
            <span className="absolute left-full ml-2 px-2 py-1 bg-zinc-900 text-white text-[11px] rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-30">
              Sticky Note
            </span>
          </button>

          {/* Text Tool */}
          <button
            onClick={() => onSelectTool('text')}
            className={`relative p-3 rounded-2xl flex items-center justify-center transition-all group ${
              currentTool === 'text'
                ? 'bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm'
                : isDarkMode
                ? 'hover:bg-zinc-800/80 text-zinc-300'
                : 'hover:bg-zinc-100 text-zinc-700'
            }`}
            title="Text Tool"
          >
            <Type className="w-5 h-5" />
            <span className="absolute left-full ml-2 px-2 py-1 bg-zinc-900 text-white text-[11px] rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-30">
              Text Tool
            </span>
          </button>

          {/* Shapes & Connectors Menu */}
          <button
            onClick={() => onSelectTool('rectangle')}
            className={`relative p-3 rounded-2xl flex items-center justify-center transition-all group ${
              ['rectangle', 'ellipse', 'diamond', 'arrow', 'line', 'server', 'db', 'cloud', 'client', 'api'].includes(currentTool)
                ? 'bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-bold shadow-sm'
                : isDarkMode
                ? 'hover:bg-zinc-800/80 text-zinc-300'
                : 'hover:bg-zinc-100 text-zinc-700'
            }`}
            title="Shapes & Architecture Stencils"
          >
            <Shapes className="w-5 h-5" />
            <span className="absolute left-full ml-2 px-2 py-1 bg-zinc-900 text-white text-[11px] rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-30">
              Shapes & Architecture Stencils
            </span>
          </button>

          <div className="h-[1px] bg-zinc-300 dark:bg-zinc-700 my-1" />

          {/* Expand / More Tools Button (Opens full customization/tool palette) */}
          <button
            onClick={onOpenCustomize}
            className={`relative p-3 rounded-2xl flex items-center justify-center transition-all group ${
              isDarkMode ? 'hover:bg-zinc-800/80 text-zinc-400 hover:text-zinc-200' : 'hover:bg-zinc-100 text-zinc-600'
            }`}
            title="More Tools & Customization"
          >
            <ChevronsDown className="w-5 h-5" />
            <span className="absolute left-full ml-2 px-2 py-1 bg-zinc-900 text-white text-[11px] rounded shadow-md opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-30">
              More Tools & Customization
            </span>
          </button>
        </div>
      </div>

      {/* Undo / Redo Pill */}
      <div className={`flex flex-col p-1.5 rounded-3xl border shadow-2xl backdrop-blur-md items-center justify-center space-y-1 ${
        isDarkMode ? 'bg-zinc-900/95 border-zinc-800 text-zinc-200' : 'bg-white/95 border-zinc-200/80 text-zinc-700'
      }`}>
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-3 rounded-2xl hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 className="w-5 h-5" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-3 rounded-2xl hover:bg-zinc-200 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
