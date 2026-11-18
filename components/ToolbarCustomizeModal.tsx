'use client';

import React from 'react';
import { X, Sliders, Check, Eye, EyeOff, ArrowUp, ArrowDown } from 'lucide-react';
import { ToolType } from '@/types/whiteboard';

interface ToolConfig {
  type: ToolType;
  label: string;
  enabled: boolean;
}

interface ToolbarCustomizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  toolConfigs: ToolConfig[];
  onToggleTool: (type: ToolType) => void;
  onMoveTool: (index: number, direction: 'up' | 'down') => void;
  onResetTools: () => void;
  isDarkMode: boolean;
}

export default function ToolbarCustomizeModal({
  isOpen,
  onClose,
  toolConfigs,
  onToggleTool,
  onMoveTool,
  onResetTools,
  isDarkMode,
}: ToolbarCustomizeModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className={`w-full max-w-md rounded-2xl shadow-2xl border p-6 relative ${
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
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Customize Toolbar</h2>
            <p className="text-xs text-zinc-400">Show, hide, and reorder tools in your vertical toolbar</p>
          </div>
        </div>

        <div className="space-y-2 max-h-80 overflow-y-auto pr-1 mb-6">
          {toolConfigs.map((tool, index) => (
            <div
              key={tool.type}
              className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                tool.enabled 
                  ? (isDarkMode ? 'bg-zinc-800/60 border-zinc-700' : 'bg-zinc-50 border-zinc-200')
                  : (isDarkMode ? 'bg-zinc-900/40 border-zinc-800/50 opacity-50' : 'bg-zinc-100/50 border-zinc-200 opacity-50')
              }`}
            >
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => onToggleTool(tool.type)}
                  className={`p-1.5 rounded-lg transition-colors ${
                    tool.enabled ? 'text-indigo-500 bg-indigo-500/10' : 'text-zinc-400 bg-zinc-500/10'
                  }`}
                  title={tool.enabled ? 'Disable Tool' : 'Enable Tool'}
                >
                  {tool.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <span className="font-semibold text-sm capitalize">{tool.label}</span>
              </div>

              <div className="flex items-center space-x-1">
                <button
                  onClick={() => onMoveTool(index, 'up')}
                  disabled={index === 0}
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-30"
                  title="Move Up"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onMoveTool(index, 'down')}
                  disabled={index === toolConfigs.length - 1}
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-30"
                  title="Move Down"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-inherit">
          <button
            onClick={onResetTools}
            className="text-xs font-semibold text-zinc-400 hover:text-zinc-200 underline"
          >
            Reset to Default
          </button>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold shadow transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
