'use client';

import React, { useState } from 'react';
import { TEMPLATES } from '@/lib/storage';
import { LayoutTemplate, Sparkles, ArrowRight, Copy } from 'lucide-react';

interface TemplatesScreenProps {
  onUseTemplate: (template: any) => void;
  isDarkMode: boolean;
}

const CATEGORIES = [
  'All',
  'Software Architecture',
  'System Design',
  'Database Diagrams',
  'API Workflows',
  'Wireframes',
  'Mind Maps'
];

export default function TemplatesScreen({ onUseTemplate, isDarkMode }: TemplatesScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const filteredTemplates = selectedCategory === 'All' 
    ? TEMPLATES 
    : TEMPLATES.filter(t => t.category === selectedCategory);

  return (
    <div className={`flex-1 h-screen overflow-y-auto p-8 select-none ${
      isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50/50 text-zinc-900'
    }`}>
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-md">
              <LayoutTemplate className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">Template Gallery</h1>
              <p className="text-xs text-zinc-400">Ready-to-use professional whiteboards and architecture patterns</p>
            </div>
          </div>
        </div>

        {/* Categories Filter */}
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                  : isDarkMode
                  ? 'bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
                  : 'bg-white hover:bg-zinc-100 text-zinc-600 border border-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Template Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {filteredTemplates.map((template, idx) => (
            <div
              key={idx}
              className={`group p-6 rounded-2xl border transition-all hover:shadow-xl flex flex-col justify-between ${
                isDarkMode 
                  ? 'bg-zinc-900/90 border-zinc-800 hover:border-indigo-500/50' 
                  : 'bg-white border-zinc-200 hover:border-indigo-500/50'
              }`}
            >
              <div>
                <div className="flex items-start justify-between mb-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-indigo-500/10 text-indigo-500">
                    {template.category}
                  </span>
                  <span className="text-xs text-zinc-400">{template.elements.length} elements</span>
                </div>

                <h3 className="font-bold text-base mb-2 group-hover:text-indigo-500 transition-colors">
                  {template.title}
                </h3>
                <p className="text-xs text-zinc-400 mb-6">
                  Professionally structured architecture diagram ready for customization and team presentations.
                </p>
              </div>

              <button
                onClick={() => onUseTemplate(template)}
                className="w-full flex items-center justify-center space-x-2 py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all transform hover:scale-[1.02]"
              >
                <Copy className="w-4 h-4" />
                <span>Use Template</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
