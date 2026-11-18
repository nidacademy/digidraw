'use client';

import React from 'react';
import { 
  FolderKanban, 
  Sparkles, 
  Undo2, 
  Redo2, 
  ZoomIn, 
  ZoomOut, 
  Sun, 
  Moon, 
  Grid, 
  Download, 
  HelpCircle, 
  Presentation,
  Share2,
  Upload,
  User,
  Eye,
  EyeOff
} from 'lucide-react';

interface NavbarProps {
  title: string;
  onTitleChange: (title: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  gridType: 'dots' | 'lines' | 'none';
  onToggleGrid: () => void;
  onOpenBoards: () => void;
  onOpenAiModal: () => void;
  onOpenExportModal: () => void;
  onOpenHelpModal: () => void;
  presentationMode: boolean;
  onTogglePresentation: () => void;
  drawAndExplainMode: boolean;
  onToggleDrawAndExplain: () => void;
}

export default function Navbar({
  title,
  onTitleChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  isDarkMode,
  onToggleDarkMode,
  gridType,
  onToggleGrid,
  onOpenBoards,
  onOpenAiModal,
  onOpenExportModal,
  onOpenHelpModal,
  presentationMode,
  onTogglePresentation,
  drawAndExplainMode,
  onToggleDrawAndExplain,
}: NavbarProps) {
  return (
    <header className={`h-16 px-6 flex items-center justify-between border-b select-none transition-colors duration-200 z-30 relative ${
      isDarkMode ? 'bg-zinc-900/95 border-zinc-800 text-zinc-100' : 'bg-white/95 border-zinc-200 text-zinc-800'
    } backdrop-blur-md`}>
      {/* Left: Miro exact top-left branding */}
      <div className="flex items-center space-x-3">
        <div className="flex items-center space-x-2 bg-white dark:bg-zinc-800 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 shadow-sm">
          <span className="font-black text-base tracking-tighter text-zinc-900 dark:text-zinc-100 font-sans">miro</span>
          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-indigo-600 text-white rounded-md">lite</span>
        </div>

        <button
          onClick={onOpenExportModal}
          className={`p-2 rounded-xl border transition-colors shadow-sm ${
            isDarkMode ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-300' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
          }`}
          title="Export / Upload"
        >
          <Upload className="w-4 h-4" />
        </button>

        {!drawAndExplainMode && (
          <>
            <div className="h-5 w-[1px] bg-zinc-300 dark:bg-zinc-700 mx-1" />
            <button
              onClick={onOpenBoards}
              className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl text-sm font-medium transition-colors border border-transparent hover:border-zinc-300 dark:hover:border-zinc-700 ${
                isDarkMode ? 'hover:bg-zinc-800 text-zinc-300' : 'hover:bg-zinc-100 text-zinc-700'
              }`}
              title="Switch Whiteboard"
            >
              <FolderKanban className="w-4 h-4 text-indigo-500" />
              <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                className="bg-transparent border-b border-transparent hover:border-zinc-400 focus:border-indigo-500 focus:outline-none px-1 font-semibold w-40 sm:w-56 truncate cursor-pointer"
                title="Click to rename whiteboard"
              />
            </button>
          </>
        )}
      </div>

      {/* Center: Draw & Explain Mode Toggle Pill */}
      <div className="flex items-center space-x-2">
        <button
          onClick={onToggleDrawAndExplain}
          className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold shadow-sm transition-all ${
            drawAndExplainMode
              ? 'bg-indigo-600 border-indigo-500 text-white shadow-indigo-600/25'
              : isDarkMode ? 'bg-zinc-800 border-zinc-700 text-zinc-300' : 'bg-zinc-100 border-zinc-200 text-zinc-700'
          }`}
          title="Toggle Draw and Explain Mode"
        >
          {drawAndExplainMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>Draw & Explain Mode</span>
        </button>

        {!drawAndExplainMode && (
          <button
            onClick={onOpenAiModal}
            className="hidden md:flex items-center space-x-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full text-xs font-semibold shadow-sm transition-all"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Generator</span>
          </button>
        )}
      </div>

      {/* Right: Full Pro Controls vs Minimalist */}
      <div className="flex items-center space-x-3">
        {!drawAndExplainMode && (
          <>
            <button
              onClick={onToggleGrid}
              className={`p-2 rounded-xl border transition-colors shadow-sm ${
                gridType !== 'none' 
                  ? (isDarkMode ? 'bg-zinc-800 border-indigo-500/50 text-indigo-400' : 'bg-indigo-50 border-indigo-200 text-indigo-600') 
                  : (isDarkMode ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-400' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-600')
              }`}
              title={`Grid Type: ${gridType}`}
            >
              <Grid className="w-4 h-4" />
            </button>

            <button
              onClick={onToggleDarkMode}
              className={`p-2 rounded-xl border transition-colors shadow-sm ${
                isDarkMode ? 'border-zinc-700 hover:bg-zinc-800 text-amber-400' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-600'
              }`}
              title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={onTogglePresentation}
              className={`p-2 rounded-xl border transition-colors shadow-sm ${
                presentationMode 
                  ? 'bg-emerald-600 border-emerald-500 text-white' 
                  : (isDarkMode ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-400' : 'border-zinc-200 hover:bg-zinc-100 text-zinc-600')
              }`}
              title={presentationMode ? 'Exit Presentation Mode' : 'Presentation Mode'}
            >
              <Presentation className="w-4 h-4" />
            </button>

            <div className="h-5 w-[1px] bg-zinc-300 dark:bg-zinc-700 mx-0.5" />
          </>
        )}

        <button
          onClick={onOpenExportModal}
          className="flex items-center space-x-1.5 px-4 py-2 bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 rounded-xl text-xs font-bold shadow-md transition-all"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>Share board</span>
        </button>
      </div>
    </header>
  );
}
