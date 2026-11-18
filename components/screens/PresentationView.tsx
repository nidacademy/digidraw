'use client';

import React, { useState } from 'react';
import { WhiteboardElement } from '@/types/whiteboard';
import { Presentation, X } from 'lucide-react';

interface PresentationViewProps {
  projectTitle: string;
  elements: WhiteboardElement[];
  isDarkMode: boolean;
  onExit: () => void;
}

export default function PresentationView({
  projectTitle,
  elements,
  isDarkMode,
  onExit,
}: PresentationViewProps) {
  const [panX, setPanX] = useState(200);
  const [panY, setPanY] = useState(150);
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button === 0 || e.button === 1 || e.shiftKey) {
      setIsPanning(true);
      setStartPan({ x: e.clientX - panX, y: e.clientY - panY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPanX(e.clientX - startPan.x);
      setPanY(e.clientY - startPan.y);
    }
  };

  return (
    <div 
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={() => setIsPanning(false)}
      className={`fixed inset-0 z-50 overflow-hidden flex flex-col select-none cursor-default ${
        isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-900 text-zinc-100'
      }`}
    >
      {/* Presentation Top Bar */}
      <div className="absolute top-4 left-1/2 transform -translate-x-1/2 px-6 py-2 bg-zinc-900/90 backdrop-blur-md border border-zinc-800 rounded-full flex items-center space-x-4 shadow-2xl z-50">
        <div className="flex items-center space-x-2">
          <Presentation className="w-4 h-4 text-emerald-400" />
          <span className="font-bold text-xs">{projectTitle} (Presentation Mode)</span>
        </div>

        <div className="h-4 w-[1px] bg-zinc-700" />

        <button
          onClick={onExit}
          className="flex items-center space-x-1 px-3 py-1 bg-red-600 hover:bg-red-500 text-white rounded-full text-xs font-semibold transition-all"
        >
          <X className="w-3.5 h-3.5" />
          <span>Exit Presentation</span>
        </button>
      </div>

      {/* Canvas Area */}
      <div 
        className="absolute inset-0 overflow-hidden origin-top-left"
        style={{ transform: `translate(${panX}px, ${panY}px) scale(${zoom})` }}
      >
        {elements.map((el) => (
          <div
            key={el.id}
            className="absolute rounded-xl p-3 flex flex-col items-center justify-center shadow-lg border"
            style={{
              left: `${el.x}px`,
              top: `${el.y}px`,
              width: `${el.width}px`,
              height: `${el.height}px`,
              backgroundColor: el.backgroundColor === 'transparent' ? '#18181b' : el.backgroundColor,
              borderColor: el.strokeColor,
              borderWidth: '2px',
              color: el.strokeColor,
            }}
          >
            <span className="font-bold text-sm text-center">{el.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
