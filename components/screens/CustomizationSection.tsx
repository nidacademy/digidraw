'use client';

import React, { useRef, useState } from 'react';
import { Check, ImageUp, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import { Panel, techStyles } from '@/components/screens/techUi';
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT,
  DEFAULT_APPEARANCE,
  FONTS,
  readLogoFile,
  resetAppearance,
  saveAppearance,
  useAppearance,
} from '@/lib/appearance';

/** Settings → Customization: logo, name, tagline, accent colour and font. */
export default function CustomizationSection({ isDarkMode, index }: { isDarkMode: boolean; index: string }) {
  const t = techStyles(isDarkMode);
  const a = useAppearance();
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const accent = a.accent ?? DEFAULT_ACCENT;
  const customized = JSON.stringify(a) !== JSON.stringify(DEFAULT_APPEARANCE);

  const save = (patch: Parameters<typeof saveAppearance>[0]) => {
    setError(saveAppearance(patch) ? '' : 'The browser storage is full. Try a smaller logo.');
  };

  const onLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      save({ logo: await readLogoFile(file) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not use that image.');
    }
  };

  const label = 'font-bold text-sm';
  const help = `text-xs ${t.muted}`;
  const row = `${t.inset} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4`;

  return (
    <Panel
      isDarkMode={isDarkMode}
      index={index}
      title="Customization"
      icon={<Sparkles className="w-3.5 h-3.5" />}
      description="Make the app yours: logo, name, accent colour and font. Changes apply right away and are kept in this browser."
    >
      <div className="grid lg:grid-cols-[minmax(0,1fr)_260px] gap-5">
        <div className="space-y-3 min-w-0">
          {/* Logo */}
          <div className={row}>
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`w-16 h-16 shrink-0 rounded-xl border flex items-center justify-center ${
                  isDarkMode ? 'border-night-line bg-night-3' : 'border-sand-line bg-white'
                }`}
              >
                <AppLogo size={44} />
              </div>
              <div className="min-w-0">
                <p className={label}>Logo</p>
                <p className={help}>PNG, JPEG, WebP or SVG. Square works best; large images are scaled to 256 px.</p>
              </div>
            </div>
            <div className="flex gap-2 shrink-0">
              <button onClick={() => fileRef.current?.click()} className={t.secondaryBtn}>
                <ImageUp className="w-4 h-4" />
                Upload
              </button>
              {a.logo && (
                <button onClick={() => save({ logo: null })} className={t.secondaryBtn} title="Back to the default logo">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={onLogo} className="hidden" />
            </div>
          </div>

          {/* Name + tagline */}
          <div className={`${t.inset} p-4 grid sm:grid-cols-2 gap-4`}>
            <label className="block">
              <span className={label}>App name</span>
              <input
                value={a.appName}
                maxLength={40}
                onChange={e => save({ appName: e.target.value })}
                onBlur={e => !e.target.value.trim() && save({ appName: DEFAULT_APPEARANCE.appName })}
                className={`${t.field} w-full mt-1.5`}
                placeholder={DEFAULT_APPEARANCE.appName}
              />
              <span className={`${help} block mt-1`}>Sidebar, editor welcome screen and browser tab.</span>
            </label>
            <label className="block">
              <span className={label}>Tagline</span>
              <input
                value={a.tagline}
                maxLength={60}
                onChange={e => save({ tagline: e.target.value })}
                className={`${t.field} w-full mt-1.5`}
                placeholder="e.g. by Your Company (empty hides it)"
              />
              <span className={`${help} block mt-1`}>The small line under the name.</span>
            </label>
          </div>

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
          <p className={`font-mono text-[10px] uppercase tracking-[0.14em] mb-2 ${t.muted}`}>preview</p>
          <div className={`${t.inset} overflow-hidden`}>
            <div className={`h-16 px-4 flex items-center gap-2.5 border-b ${t.line}`}>
              <AppLogo size={34} className="shrink-0" />
              <div className="leading-none min-w-0">
                <div className="font-black text-[15px] tracking-tight truncate">{a.appName || DEFAULT_APPEARANCE.appName}</div>
                {a.tagline && (
                  <div className="text-[11px] font-semibold text-brand-500 mt-1 truncate">{a.tagline}</div>
                )}
              </div>
            </div>
            <div className="p-3 space-y-2">
              <div className="h-8 rounded-lg bg-brand-600 text-white text-xs font-bold flex items-center px-3">Home</div>
              <div className={`h-8 rounded-lg text-xs font-semibold flex items-center px-3 ${t.muted}`}>My whiteboards</div>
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
      {error && <p className="mt-3 font-mono text-xs text-red-500">{error}</p>}
    </Panel>
  );
}
