'use client';

import React, { useState } from 'react';
import { Sparkles, X, Loader2, ArrowRight } from 'lucide-react';
import { WhiteboardElement } from '@/types/whiteboard';

interface AiDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddElements: (elements: WhiteboardElement[]) => void;
  isDarkMode: boolean;
}

const PRESET_PROMPTS = [
  'Microservices Auth & Payment Flow',
  'AWS Serverless Event-Driven Architecture',
  'E-commerce PostgreSQL Database Schema',
  'CI/CD Pipeline with GitHub Actions & Docker',
  'Real-time Chat App WebSocket Architecture'
];

export default function AiDiagramModal({ isOpen, onClose, onAddElements, isDarkMode }: AiDiagramModalProps) {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async (targetPrompt?: string) => {
    const textToUse = targetPrompt || prompt;
    if (!textToUse.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/ai/diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: textToUse }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate diagram');
      }

      const newElements: WhiteboardElement[] = [];

      if (data.elements && Array.isArray(data.elements)) {
        data.elements.forEach((el: any) => {
          newElements.push({
            id: 'ai-' + Math.random().toString(36).substr(2, 9),
            type: el.type || 'server',
            x: el.x || 100,
            y: el.y || 100,
            width: el.width || 140,
            height: el.height || 90,
            angle: 0,
            strokeColor: el.strokeColor || '#6366f1',
            backgroundColor: el.backgroundColor || (isDarkMode ? '#1e1b4b' : '#ede9fe'),
            fillStyle: 'solid',
            strokeWidth: 'bold',
            strokeStyle: 'solid',
            roughness: 1,
            opacity: 100,
            text: el.text || 'AI Node',
            fontSize: 14,
            fontFamily: 'hand',
            seed: Math.floor(Math.random() * 100000),
          });
        });
      }

      if (data.connectors && Array.isArray(data.connectors)) {
        data.connectors.forEach((conn: any) => {
          newElements.push({
            id: 'ai-conn-' + Math.random().toString(36).substr(2, 9),
            type: 'arrow',
            x: conn.x || 100,
            y: conn.y || 100,
            width: conn.width || 100,
            height: conn.height || 0,
            angle: 0,
            strokeColor: conn.strokeColor || '#64748b',
            backgroundColor: 'transparent',
            fillStyle: 'transparent',
            strokeWidth: 'thin',
            strokeStyle: 'solid',
            roughness: 1,
            opacity: 100,
            seed: Math.floor(Math.random() * 100000),
            points: conn.points || [{ x: 0, y: 0 }, { x: 100, y: 0 }],
          });
        });
      }

      if (newElements.length > 0) {
        onAddElements(newElements);
        onClose();
      } else {
        setError('No elements generated. Try a different prompt.');
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error generating diagram');
    } finally {
      setIsLoading(false);
    }
  };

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

        <div className="flex items-center space-x-2.5 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Generate Architecture with AI</h2>
            <p className="text-xs text-zinc-400">Describe any software architecture, system flow, or database schema</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5">
              Diagram Description
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Microservices architecture for a food delivery app with API gateway, order service, payment service, and postgres DB..."
              rows={3}
              className={`w-full p-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none ${
                isDarkMode ? 'bg-zinc-800/80 border-zinc-700 text-zinc-100' : 'bg-zinc-50 border-zinc-200 text-zinc-800'
              }`}
            />
          </div>

          <div>
            <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
              Quick Suggestions
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_PROMPTS.map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    setPrompt(preset);
                    handleGenerate(preset);
                  }}
                  disabled={isLoading}
                  className={`text-xs px-2.5 py-1.5 rounded-lg border transition-colors text-left flex items-center space-x-1 ${
                    isDarkMode 
                      ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-300' 
                      : 'border-zinc-200 hover:bg-zinc-100 text-zinc-700'
                  }`}
                >
                  <span>{preset}</span>
                  <ArrowRight className="w-3 h-3 opacity-50" />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-xs">
              {error}
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => handleGenerate()}
              disabled={isLoading || !prompt.trim()}
              className="flex items-center space-x-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-sm font-semibold shadow-md transition-all"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isLoading ? 'Generating Architecture...' : 'Generate Diagram'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
