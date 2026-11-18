'use client';

import React, { useRef, useState, useEffect } from 'react';
import { WhiteboardElement, ToolType, Point } from '@/types/whiteboard';
import { 
  Server, 
  Database, 
  Cloud, 
  Laptop, 
  Network, 
  Square, 
  Circle, 
  Diamond as DiamondIcon, 
  StickyNote as StickyIcon 
} from 'lucide-react';

interface CanvasProps {
  elements: WhiteboardElement[];
  selectedElementIds: string[];
  currentTool: ToolType;
  panX: number;
  panY: number;
  zoom: number;
  isDarkMode: boolean;
  gridType: 'dots' | 'lines' | 'none';
  presentationMode: boolean;
  onUpdateElement: (id: string, updates: Partial<WhiteboardElement>) => void;
  onAddElement: (element: WhiteboardElement) => void;
  onSelectElements: (ids: string[]) => void;
  onPanChange: (x: number, y: number) => void;
  onZoomChange: (zoom: number) => void;
}

export default function Canvas({
  elements,
  selectedElementIds,
  currentTool,
  panX,
  panY,
  zoom,
  isDarkMode,
  gridType,
  presentationMode,
  onUpdateElement,
  onAddElement,
  onSelectElements,
  onPanChange,
  onZoomChange,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [startPan, setStartPan] = useState({ x: 0, y: 0 });
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentDraftElement, setCurrentDraftElement] = useState<WhiteboardElement | null>(null);
  const [draftPoints, setDraftPoints] = useState<Point[]>([]);
  const [laserPoints, setLaserPoints] = useState<{ x: number; y: number; time: number }[]>([]);

  // Handle Wheel for Zoom & Pan
  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
      const newZoom = Math.max(0.1, Math.min(5, zoom * zoomFactor));
      onZoomChange(newZoom);
    } else {
      onPanChange(panX - e.deltaX, panY - e.deltaY);
    }
  };

  // Laser pointer fade effect
  useEffect(() => {
    if (presentationMode && laserPoints.length > 0) {
      const timer = setInterval(() => {
        const now = Date.now();
        setLaserPoints(prev => prev.filter(p => now - p.time < 800));
      }, 50);
      return () => clearInterval(timer);
    }
  }, [presentationMode, laserPoints]);

  const handleMouseDown = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const worldX = (clientX - panX) / zoom;
    const worldY = (clientY - panY) / zoom;

    if (presentationMode) {
      setLaserPoints(prev => [...prev, { x: worldX, y: worldY, time: Date.now() }]);
      return;
    }

    if (currentTool === 'hand' || e.button === 1) {
      setIsPanning(true);
      setStartPan({ x: e.clientX - panX, y: e.clientY - panY });
      return;
    }

    if (currentTool === 'selection') {
      // Check if clicking on canvas background
      onSelectElements([]);
      return;
    }

    if (currentTool === 'pencil') {
      setIsDrawing(true);
      const newEl: WhiteboardElement = {
        id: 'el-' + Math.random().toString(36).substr(2, 9),
        type: 'pencil',
        x: worldX,
        y: worldY,
        width: 0,
        height: 0,
        angle: 0,
        strokeColor: isDarkMode ? '#f43f5e' : '#e11d48',
        backgroundColor: 'transparent',
        fillStyle: 'transparent',
        strokeWidth: 'bold',
        strokeStyle: 'solid',
        roughness: 1,
        opacity: 100,
        seed: Math.floor(Math.random() * 100000),
        points: [{ x: 0, y: 0 }],
      };
      setCurrentDraftElement(newEl);
      setDraftPoints([{ x: 0, y: 0 }]);
      return;
    }

    // Creating shapes / sticky / nodes
    const defaultWidth = currentTool === 'sticky' ? 160 : currentTool === 'server' || currentTool === 'db' ? 130 : 120;
    const defaultHeight = currentTool === 'sticky' ? 90 : currentTool === 'server' || currentTool === 'db' ? 100 : 80;

    const newEl: WhiteboardElement = {
      id: 'el-' + Math.random().toString(36).substr(2, 9),
      type: currentTool,
      x: worldX,
      y: worldY,
      width: defaultWidth,
      height: defaultHeight,
      angle: 0,
      strokeColor: isDarkMode ? '#a5b4fc' : '#4f46e5',
      backgroundColor: currentTool === 'sticky' ? '#fef08a' : (isDarkMode ? '#1e1b4b' : '#ede9fe'),
      fillStyle: 'solid',
      strokeWidth: 'bold',
      strokeStyle: 'solid',
      roughness: 1,
      opacity: 100,
      text: currentTool === 'sticky' ? 'Note...' : currentTool === 'text' ? 'Type text...' : currentTool.toUpperCase(),
      fontSize: 14,
      fontFamily: 'hand',
      seed: Math.floor(Math.random() * 100000),
    };

    onAddElement(newEl);
    onSelectElements([newEl.id]);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;
    const worldX = (clientX - panX) / zoom;
    const worldY = (clientY - panY) / zoom;

    if (presentationMode && e.buttons === 1) {
      setLaserPoints(prev => [...prev, { x: worldX, y: worldY, time: Date.now() }]);
      return;
    }

    if (isPanning) {
      onPanChange(e.clientX - startPan.x, e.clientY - startPan.y);
      return;
    }

    if (isDrawing && currentDraftElement) {
      const relX = worldX - currentDraftElement.x;
      const relY = worldY - currentDraftElement.y;
      const newPoints = [...draftPoints, { x: relX, y: relY }];
      setDraftPoints(newPoints);
      setCurrentDraftElement({
        ...currentDraftElement,
        points: newPoints,
      });
    }
  };

  const handleMouseUp = () => {
    if (isPanning) setIsPanning(false);
    if (isDrawing && currentDraftElement) {
      setIsDrawing(false);
      if (draftPoints.length > 1) {
        onAddElement(currentDraftElement);
        onSelectElements([currentDraftElement.id]);
      }
      setCurrentDraftElement(null);
      setDraftPoints([]);
    }
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      className={`absolute inset-0 overflow-hidden select-none cursor-crosshair ${
        isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50 text-zinc-900'
      }`}
    >
      {/* Background Grid Pattern */}
      {gridType !== 'none' && (
        <div 
          className="absolute inset-0 pointer-events-none opacity-40"
          style={{
            backgroundImage: gridType === 'dots' 
              ? `radial-gradient(${isDarkMode ? '#3f3f46' : '#cbd5e1'} 1.5px, transparent 1.5px)`
              : `linear-gradient(to right, ${isDarkMode ? '#27272a' : '#e2e8f0'} 1px, transparent 1px), linear-gradient(to bottom, ${isDarkMode ? '#27272a' : '#e2e8f0'} 1px, transparent 1px)`,
            backgroundSize: gridType === 'dots' ? '24px 24px' : '32px 32px',
            backgroundPosition: `${panX}px ${panY}px`
          }}
        />
      )}

      {/* World Transform Layer */}
      <div 
        className="absolute inset-0 pointer-events-none origin-top-left"
        style={{
          transform: `translate(${panX}px, ${panY}px) scale(${zoom})`
        }}
      >
        {elements.map((el) => {
          const isSelected = selectedElementIds.includes(el.id);

          return (
            <div
              key={el.id}
              onClick={(e) => {
                e.stopPropagation();
                onSelectElements([el.id]);
              }}
              className={`absolute pointer-events-auto cursor-pointer transition-shadow group ${
                isSelected ? 'ring-2 ring-indigo-500 ring-offset-2 rounded-lg' : ''
              }`}
              style={{
                left: `${el.x}px`,
                top: `${el.y}px`,
                width: `${el.width}px`,
                height: `${el.height}px`,
                backgroundColor: el.backgroundColor === 'transparent' ? 'transparent' : el.backgroundColor,
                borderColor: el.strokeColor,
                borderWidth: el.strokeWidth === 'bold' ? '3px' : '1px',
                borderStyle: el.strokeStyle,
                borderRadius: el.type === 'ellipse' ? '50%' : '12px',
                opacity: el.opacity / 100,
              }}
            >
              {/* Element Content Render */}
              <div className="w-full h-full flex flex-col items-center justify-center p-2 relative overflow-hidden">
                {el.type === 'server' && <Server className="w-6 h-6 mb-1 opacity-80" />}
                {el.type === 'db' && <Database className="w-6 h-6 mb-1 opacity-80" />}
                {el.type === 'cloud' && <Cloud className="w-6 h-6 mb-1 opacity-80" />}
                {el.type === 'client' && <Laptop className="w-6 h-6 mb-1 opacity-80" />}
                {el.type === 'api' && <Network className="w-6 h-6 mb-1 opacity-80" />}
                {el.type === 'sticky' && <StickyIcon className="w-4 h-4 absolute top-2 left-2 opacity-40" />}

                {el.text && (
                  <span 
                    className="text-center font-medium truncate w-full px-1"
                    style={{ fontSize: `${el.fontSize || 14}px`, color: el.strokeColor }}
                  >
                    {el.text}
                  </span>
                )}
              </div>

              {/* Resize / Selection Handles */}
              {isSelected && !presentationMode && (
                <div className="absolute -top-1.5 -left-1.5 w-3 h-3 bg-indigo-600 border border-white rounded-full cursor-nwse-resize" />
              )}
              {isSelected && !presentationMode && (
                <div className="absolute -top-1.5 -right-1.5 w-3 h-3 bg-indigo-600 border border-white rounded-full cursor-nesw-resize" />
              )}
              {isSelected && !presentationMode && (
                <div className="absolute -bottom-1.5 -left-1.5 w-3 h-3 bg-indigo-600 border border-white rounded-full cursor-nesw-resize" />
              )}
              {isSelected && !presentationMode && (
                <div className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-indigo-600 border border-white rounded-full cursor-nwse-resize" />
              )}
            </div>
          );
        })}

        {/* Draft Pencil Path */}
        {currentDraftElement && currentDraftElement.points && (
          <svg className="absolute inset-0 pointer-events-none overflow-visible">
            <path
              d={`M ${currentDraftElement.x} ${currentDraftElement.y} ` + currentDraftElement.points.map(p => `L ${currentDraftElement.x + p.x} ${currentDraftElement.y + p.y}`).join(' ')}
              fill="none"
              stroke={currentDraftElement.strokeColor}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Laser Pointer Trails */}
        {laserPoints.map((lp, i) => (
          <div
            key={i}
            className="absolute w-4 h-4 rounded-full bg-red-500 pointer-events-none transform -translate-x-2 -translate-y-2 shadow-[0_0_12px_#ef4444] animate-ping opacity-80"
            style={{ left: lp.x, top: lp.y }}
          />
        ))}
      </div>
    </div>
  );
}
