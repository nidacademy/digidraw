'use client';

import React, { useState } from 'react';
import { CheckCircle2, ExternalLink, Eye, EyeOff, Image as ImageIcon, KeyRound, Loader2, Sparkles, XCircle } from 'lucide-react';
import {
  getImageProvider,
  getTextProvider,
  IMAGE_PROVIDERS,
  SERVICES,
  TEXT_PROVIDERS,
  type ImageProviderId,
  type ServiceId,
  type TextProviderId,
} from '@/lib/aiProviders';
import { loadAiSettings, saveAiSettings, type AiSettings } from '@/lib/aiSettings';
import { Panel, techStyles } from '@/components/screens/techUi';

interface Props {
  isDarkMode: boolean;
}

type TestState = { busy: true } | { busy: false; ok: boolean; message: string };

/** Settings → AI integration: API keys per service, and which ones Generate with AI uses. */
export default function AiIntegrationSection({ isDarkMode }: Props) {
  const [settings, setSettings] = useState<AiSettings>(loadAiSettings);
  const [shown, setShown] = useState<Partial<Record<ServiceId, boolean>>>({});
  const [tests, setTests] = useState<Partial<Record<ServiceId, TestState>>>({});
  const [models, setModels] = useState<Partial<Record<ServiceId, string[]>>>({});
  const [saveFailed, setSaveFailed] = useState(false);

  const update = (fn: (s: AiSettings) => AiSettings) => {
    const next = fn(settings);
    setSettings(next);
    setSaveFailed(!saveAiSettings(next));
  };

  const setKey = (id: ServiceId, value: string) => {
    update(s => ({ ...s, keys: { ...s.keys, [id]: value } }));
    setTests(t => ({ ...t, [id]: undefined }));
  };

  const test = async (id: ServiceId) => {
    const apiKey = settings.keys[id]?.trim();
    if (!apiKey) return;
    setTests(t => ({ ...t, [id]: { busy: true } }));
    try {
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: id, apiKey }),
      });
      const data = await res.json();
      setTests(t => ({ ...t, [id]: { busy: false, ok: !!data.ok, message: data.message || (data.ok ? 'Key works.' : 'Key rejected.') } }));
      if (Array.isArray(data.models) && data.models.length) setModels(m => ({ ...m, [id]: data.models }));
    } catch {
      setTests(t => ({ ...t, [id]: { busy: false, ok: false, message: 'Could not reach the app server.' } }));
    }
  };

  const ts = techStyles(isDarkMode);
  const muted = ts.muted;
  const field = ts.field;
  const inner = `${ts.inset} p-4`;
  const smallBtn = `${ts.secondaryBtn} !px-3.5`;
  const label = `block font-mono text-[10px] font-medium uppercase tracking-[0.14em] mb-1.5 ${ts.faint}`;

  const text = getTextProvider(settings.textProvider);
  const image = settings.imageProvider === 'none' ? undefined : getImageProvider(settings.imageProvider);
  const textKeyMissing = settings.textProvider !== 'gemini' && !settings.keys[settings.textProvider];
  const imageKeyMissing = !!image && !settings.keys[image.id];

  return (
    <Panel
      isDarkMode={isDarkMode}
      index="03"
      title="AI integration"
      icon={<Sparkles className="w-3.5 h-3.5" />}
      description="Choose the services Generate with AI uses. Keys are saved in this browser only, are not part of backups, and are sent to the service only when you generate or test."
    >
      {saveFailed && (
        <p className="mb-4 p-3 rounded-xl border bg-red-500/10 border-red-500/30 text-red-500 text-sm font-semibold">
          This browser blocked saving the settings.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        <div className={inner}>
          <p className="font-bold text-sm mb-0.5 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" /> Diagram text
          </p>
          <p className={`text-xs mb-3 ${muted}`}>Plans and writes the board.</p>
          <label htmlFor="ai-text-provider" className={label}>Service</label>
          <select
            id="ai-text-provider"
            value={settings.textProvider}
            onChange={e => update(s => ({ ...s, textProvider: e.target.value as TextProviderId }))}
            className={`${field} w-full mb-3`}
          >
            {TEXT_PROVIDERS.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <label htmlFor="ai-text-model" className={label}>Model</label>
          <input
            id="ai-text-model"
            list="ai-text-models"
            value={settings.textModels[text.id] ?? ''}
            onChange={e => update(s => ({ ...s, textModels: { ...s.textModels, [text.id]: e.target.value } }))}
            placeholder={text.defaultModel}
            spellCheck={false}
            className={`${field} w-full`}
          />
          <datalist id="ai-text-models">
            {(models[text.id] ?? text.suggestions).map(m => <option key={m} value={m} />)}
          </datalist>
          {textKeyMissing && <p className="mt-2 text-xs font-semibold text-red-500">Add a {text.name} key below.</p>}
        </div>

        <div className={inner}>
          <p className="font-bold text-sm mb-0.5 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-brand-500" /> Pictures
          </p>
          <p className={`text-xs mb-3 ${muted}`}>Fills the picture boxes of a generated board.</p>
          <label htmlFor="ai-image-provider" className={label}>Service</label>
          <select
            id="ai-image-provider"
            value={settings.imageProvider}
            onChange={e => update(s => ({ ...s, imageProvider: e.target.value as ImageProviderId | 'none' }))}
            className={`${field} w-full mb-3`}
          >
            <option value="none">No pictures</option>
            {IMAGE_PROVIDERS.map(p => (
              <option key={p.id} value={p.id}>{p.name}: {p.description}</option>
            ))}
          </select>
          {image?.defaultModel && (
            <>
              <label htmlFor="ai-image-model" className={label}>Model</label>
              <input
                id="ai-image-model"
                list="ai-image-models"
                value={settings.imageModels[image.id] ?? ''}
                onChange={e => update(s => ({ ...s, imageModels: { ...s.imageModels, [image.id]: e.target.value } }))}
                placeholder={image.defaultModel}
                spellCheck={false}
                className={`${field} w-full`}
              />
              <datalist id="ai-image-models">
                {(models[image.id] ?? image.suggestions).map(m => <option key={m} value={m} />)}
              </datalist>
            </>
          )}
          {imageKeyMissing && <p className="mt-2 text-xs font-semibold text-red-500">Add a {image.name} key below.</p>}
        </div>
      </div>

      <p className={`font-mono text-[11px] font-medium uppercase tracking-[0.14em] mb-3 flex items-center gap-1.5 ${muted}`}>
        <KeyRound className="w-3.5 h-3.5 text-brand-500" /> api_keys
        <span className={ts.faint}>[{SERVICES.filter(svc => settings.keys[svc.id]).length}/{SERVICES.length} set]</span>
      </p>
      <div className="space-y-3">
        {SERVICES.map(svc => {
          const value = settings.keys[svc.id] ?? '';
          const t = tests[svc.id];
          const inUse = settings.textProvider === svc.id || settings.imageProvider === svc.id;
          return (
            <div key={svc.id} className={inner}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
                <label htmlFor={`ai-key-${svc.id}`} className="font-bold text-sm">
                  {svc.name}
                  {inUse && (
                    <span className="ml-2 align-middle px-1.5 py-0.5 rounded border border-brand-500/40 bg-brand-500/10 text-brand-500 font-mono text-[10px] font-medium uppercase tracking-wider">
                      in_use
                    </span>
                  )}
                </label>
                <a href={svc.keyUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-600 hover:underline inline-flex items-center gap-1">
                  Get a key <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className={`text-xs mb-2.5 ${muted}`}>{svc.use}</p>
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <input
                    id={`ai-key-${svc.id}`}
                    type={shown[svc.id] ? 'text' : 'password'}
                    value={value}
                    onChange={e => setKey(svc.id, e.target.value)}
                    placeholder={svc.keyHint}
                    autoComplete="off"
                    spellCheck={false}
                    className={`${field} w-full pr-10 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShown(s => ({ ...s, [svc.id]: !s[svc.id] }))}
                    aria-label={shown[svc.id] ? 'Hide key' : 'Show key'}
                    className="absolute right-1 top-1 h-8 w-8 inline-flex items-center justify-center rounded-lg text-zinc-400 hover:text-brand-500"
                  >
                    {shown[svc.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <button onClick={() => test(svc.id)} disabled={!value.trim() || t?.busy} className={smallBtn}>
                  {t?.busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Test
                </button>
              </div>
              {t && !t.busy && (
                <p role="status" className={`mt-2 font-mono text-[11px] flex items-start gap-1.5 ${t.ok ? 'text-emerald-600' : 'text-red-500'}`}>
                  {t.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-px" /> : <XCircle className="w-3.5 h-3.5 shrink-0 mt-px" />}
                  <span className="break-words min-w-0">{t.message}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
