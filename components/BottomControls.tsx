'use client';

import React from 'react';
import { ZoomIn, ZoomOut, HelpCircle, Compass } from 'lucide-react';

interface BottomControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onOpenHelpModal: () => void;
  isDarkMode: boolean;
}

export default function BottomControls({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onOpenHelpModal,
  isDarkMode,
}: BottomControlsProps) {
  return (
    <div className={`absolute bottom-6 right-6 flex items-center space-x-2 px-3 py-2 rounded-2xl border shadow-2xl z-20 backdrop-blur-md transition-colors duration-200 ${
      isDarkMode ? 'bg-zinc-900/90 border-zinc-800 text-zinc-200' : 'bg-white/90 border-zinc-200 text-zinc-800'
    }`}>
      <button
        onClick={onZoomOut}
        className="p-1.5 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        title="Zoom Out"
      >
        <ZoomOut className="w-4 h-4" />
      </button>

      <button
        onClick={onResetZoom}
        className="px-2.5 py-1 text-xs font-bold rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors min-w-[55px] text-center"
        title="Reset Zoom to 100%"
      >
        {Math.round(zoom * 100)}%
      </button>

      <button
        onClick={onZoomIn}
        className="p-1.5 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        title="Zoom In"
      >
        <ZoomIn className="w-4 h-4" />
      </button>

      <div className="h-4 w-[1px] bg-zinc-300 dark:bg-zinc-700 mx-1" />

      <button
        onClick={onOpenHelpModal}
        className="p-1.5 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        title="Shortcuts & Help"
      >
        <HelpCircle className="w-4 h-4" />
      </button>

      <button
        onClick={() => {}}
        className="p-1.5 rounded-xl hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
        title="Navigator / Mini-map"
      >
        <Compass className="w-4 h-4 text-indigo-500" />
      </button>
    </div>
  );
}
