'use client';

import React, { useState } from 'react';
import { Check, RotateCcw, Sparkles } from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import { Panel, techStyles } from '@/components/screens/techUi';
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  DEFAULT_APPEARANCE,
  FONTS,
  resetAppearance,
  saveAppearance,
  useAppearance,
} from '@/lib/appearance';

/**
 * Settings → Customization: accent colour and interface font. The app's name,
 * tagline and logo are DigiDraw's and can't be changed (lib/appearance.ts).
 */
export default function CustomizationSection({ isDarkMode }: { isDarkMode: boolean }) {
  const t = techStyles(isDarkMode);
  const a = useAppearance();
  const [error, setError] = useState('');
  const accent = a.accent ?? DEFAULT_ACCENT;
  const customized = JSON.stringify(a) !== JSON.stringify(DEFAULT_APPEARANCE);

  const save = (patch: Parameters<typeof saveAppearance>[0]) => {
    setError(saveAppearance(patch) ? '' : "The browser's storage is full, so the change couldn't be saved.");
  };

  const label = 'font-bold text-sm';
  const help = `text-xs ${t.muted}`;
  const row = `${t.inset} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4`;

  return (
    <Panel
      isDarkMode={isDarkMode}
      title="Customization"
      icon={<Sparkles className="w-3.5 h-3.5" />}
      description="Choose the accent colour and interface font. Changes apply right away and are kept in this browser."
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_260px] gap-5">
        <div className="space-y-3 min-w-0">
          {/* Accent colour */}
          <div className={row}>
            <div>
              <p className={label}>Accent colour</p>
              <p className={help}>Buttons, highlights and the editor&apos;s selected tools.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ACCENT_PRESETS.map(p => (
                <button
                  key={p.hex}
                  onClick={() => save({ accent: p.hex === DEFAULT_ACCENT ? null : p.hex })}
                  title={p.name}
                  aria-label={`${p.name} accent`}
                  aria-pressed={accent === p.hex}
                  className={`w-8 h-8 rounded-full flex items-center justify-center ring-offset-2 transition-transform hover:scale-110 ${
                    accent === p.hex ? `ring-2 ring-[var(--color-brand-500)] ${isDarkMode ? 'ring-offset-night-2' : 'ring-offset-paper'}` : ''
                  }`}
                  style={{ background: p.hex }}
                >
                  {accent === p.hex && <Check className="w-4 h-4 text-white" strokeWidth={3} />}
                </button>
              ))}
              <label
                title="Custom colour"
                className={`relative w-8 h-8 rounded-full border-2 border-dashed cursor-pointer flex items-center justify-center overflow-hidden ${t.line}`}
                style={ACCENT_PRESETS.some(p => p.hex === accent) ? undefined : { background: accent, borderStyle: 'solid' }}
              >
                <span className={`text-[10px] font-bold ${ACCENT_PRESETS.some(p => p.hex === accent) ? t.muted : 'text-white'}`}>+</span>
                <input
                  type="color"
                  value={accent}
                  onChange={e => save({ accent: e.target.value.toLowerCase() === DEFAULT_ACCENT ? null : e.target.value })}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  aria-label="Custom accent colour"
                />
              </label>
            </div>
          </div>

          {/* Font */}
          <div className={row}>
            <div>
              <p className={label}>Interface font</p>
              <p className={help}>Menus and screens. Board text keeps its own fonts.</p>
            </div>
            <div className={`flex rounded-lg border overflow-hidden ${t.line}`}>
              {FONTS.map(f => (
                <button
                  key={f.id}
                  onClick={() => save({ font: f.id })}
                  aria-pressed={a.font === f.id}
                  className={`px-3 h-9 text-sm font-semibold transition-colors ${
                    a.font === f.id ? 'bg-brand-600 text-white' : isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'
                  }`}
                  style={{ fontFamily: f.stack }}
                >
                  {f.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live preview of the sidebar brand */}
        <div className="min-w-0">
          <p className={`text-[12px] font-medium mb-2 ${t.muted}`}>Preview</p>
          <div className={`${t.inset} overflow-hidden`}>
            <div className={`h-16 px-4 flex items-center gap-2.5 border-b ${t.line}`}>
              <AppLogo size={34} className="shrink-0" />
              <div className="leading-none min-w-0">
                <div className="font-bold text-[15px] tracking-tight truncate">{a.appName}</div>
                <div className="text-[11px] font-semibold text-brand-500 mt-1 truncate">{a.tagline}</div>
              </div>
            </div>
            <div className="p-3 space-y-2">
              <div className="h-8 rounded-lg bg-brand-600 text-white text-xs font-bold flex items-center px-3">My whiteboards</div>
              <div className={`h-8 rounded-lg text-xs font-semibold flex items-center px-3 ${t.muted}`}>Templates</div>
              <button className={`${t.primaryBtn} w-full !h-9`}>New whiteboard</button>
            </div>
          </div>
          {customized && (
            <button onClick={resetAppearance} className={`${t.secondaryBtn} w-full mt-3`}>
              <RotateCcw className="w-4 h-4" />
              Reset to default
            </button>
          )}
        </div>
      </div>
      {error && <p className="mt-3 text-[13px] text-red-500">{error}</p>}
    </Panel>
  );
}
