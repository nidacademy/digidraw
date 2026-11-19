'use client';

import React, { useState } from 'react';
import { TEMPLATES, type BoardTemplate } from '@/lib/templates';
import { ArrowRight, LayoutTemplate } from 'lucide-react';
import { CornerMarks, PageHeader, ScreenShell, SectionTitle, slugify, techStyles } from '@/components/screens/techUi';

interface TemplatesScreenProps {
  onUseTemplate: (template: BoardTemplate) => void;
  isDarkMode: boolean;
}

/** Categories in the order they first appear, so a new template's category shows up on its own. */
const CATEGORIES = ['All', ...new Set(TEMPLATES.map(t => t.category))];

/** The first few component names of a spec template, as a flow preview. */
function previewLabels(t: BoardTemplate): string[] {
  return t.spec ? t.spec.nodes.slice(0, 3).map(n => n.label.split('\n')[0]) : [];
}

export default function TemplatesScreen({ onUseTemplate, isDarkMode }: TemplatesScreenProps) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const t = techStyles(isDarkMode);

  const filteredTemplates = selectedCategory === 'All' ? TEMPLATES : TEMPLATES.filter(tpl => tpl.category === selectedCategory);
  const componentCount = TEMPLATES.reduce((n, tpl) => n + (tpl.spec?.nodes.length ?? 0), 0);

  return (
    <ScreenShell isDarkMode={isDarkMode}>
      <PageHeader
        isDarkMode={isDarkMode}
        icon={<LayoutTemplate className="w-5 h-5" />}
        path="~/skairo/templates"
        status={`${TEMPLATES.length} ready`}
        eyebrow="template_gallery"
        title="Templates"
        subtitle="Ready-made architecture patterns and lesson layouts. Pick one to start a new board."
        stats={[
          { label: 'templates', value: String(TEMPLATES.length).padStart(2, '0') },
          { label: 'categories', value: String(CATEGORIES.length - 1).padStart(2, '0') },
          { label: 'components', value: componentCount.toLocaleString() },
        ]}
      />

      {/* category filter, as tabs */}
      <div role="tablist" aria-label="Template categories" className={`flex flex-wrap gap-1.5 p-1.5 rounded-xl border ${t.line} ${isDarkMode ? 'bg-night-2/80' : 'bg-white/80'}`}>
        {CATEGORIES.map(cat => {
          const active = selectedCategory === cat;
          const count = cat === 'All' ? TEMPLATES.length : TEMPLATES.filter(tpl => tpl.category === cat).length;
          return (
            <button
              key={cat}
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedCategory(cat)}
              className={`h-8 px-3 inline-flex items-center gap-2 rounded-lg font-mono text-xs transition-colors ${
                active
                  ? 'bg-brand-600 text-white'
                  : isDarkMode
                    ? 'text-zinc-400 hover:bg-night-3 hover:text-zinc-100'
                    : 'text-ink-soft hover:bg-cream hover:text-ink'
              }`}
            >
              {slugify(cat)}
              <span className={active ? 'text-white/70' : t.faint}>{count}</span>
            </button>
          );
        })}
      </div>

      <section>
        <SectionTitle
          index="01"
          eyebrow={slugify(selectedCategory)}
          title={selectedCategory === 'All' ? 'All templates' : selectedCategory}
          count={filteredTemplates.length}
          isDarkMode={isDarkMode}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTemplates.map(template => {
            const labels = previewLabels(template);
            const index = TEMPLATES.indexOf(template) + 1;
            return (
              <div key={template.title} className={`${t.card} flex flex-col overflow-hidden`}>
                <CornerMarks />
                <div className={`flex items-center justify-between gap-2 px-4 h-9 border-b font-mono text-[11px] ${t.line} ${t.faint}`}>
                  <span>tpl_{String(index).padStart(2, '0')}</span>
                  <span className="truncate">
                    {template.spec ? `${template.spec.nodes.length} nodes · ${template.spec.edges.length} edges` : template.sizeLabel?.toLowerCase()}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col">
                  <span className={`${t.tag} self-start`}>{slugify(template.category)}</span>
                  <h3 className="mt-3 font-extrabold text-[15px] leading-snug tracking-tight group-hover:text-brand-500 transition-colors">
                    {template.title}
                  </h3>
                  <p className={`mt-1.5 text-[13px] leading-relaxed ${t.muted}`}>{template.description}</p>

                  {labels.length > 0 && (
                    <div className={`mt-4 flex flex-wrap items-center gap-1 font-mono text-[10.5px] ${t.muted}`}>
                      {labels.map((label, i) => (
                        <React.Fragment key={`${label}-${i}`}>
                          {i > 0 && <span className="text-brand-500">→</span>}
                          <span className={`px-1.5 py-0.5 rounded border truncate max-w-[9rem] ${t.line} ${isDarkMode ? 'bg-night-3/60' : 'bg-cream'}`}>
                            {label}
                          </span>
                        </React.Fragment>
                      ))}
                      {(template.spec?.nodes.length ?? 0) > labels.length && <span className={t.faint}>…</span>}
                    </div>
                  )}

                  <div className="mt-auto pt-5">
                    <button onClick={() => onUseTemplate(template)} className={`${t.primaryBtn} w-full font-mono !text-xs`}>
                      <span className="text-white/70">$</span> use --template
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </ScreenShell>
  );
}
