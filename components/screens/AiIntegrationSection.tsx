'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ExternalLink, Eye, EyeOff, Image as ImageIcon, KeyRound, Loader2, Shuffle, Sparkles, XCircle } from 'lucide-react';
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
  const [saveFailed, setSaveFailed] = useState(false);
  // The newest settings, for answers that arrive after other edits.
  const latest = useRef(settings);
  const timers = useRef<Partial<Record<ServiceId, ReturnType<typeof setTimeout>>>>({});

  const update = (fn: (s: AiSettings) => AiSettings) => {
    const next = fn(latest.current);
    latest.current = next;
    setSettings(next);
    setSaveFailed(!saveAiSettings(next));
  };

  /** Check a key and load the models it can use, for the model pickers. */
  const test = async (id: ServiceId, key?: string) => {
    const apiKey = (key ?? latest.current.keys[id])?.trim();
    if (!apiKey) return;
    setTests(t => ({ ...t, [id]: { busy: true } }));
    try {
      const res = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ service: id, apiKey }),
      });
      const data = await res.json();
      // The key was changed while this one was being checked: its answer no longer applies.
      if (latest.current.keys[id]?.trim() !== apiKey) return;
      setTests(t => ({ ...t, [id]: { busy: false, ok: !!data.ok, message: data.message || (data.ok ? 'Key works.' : 'Key rejected.') } }));
      const list = (v: unknown) => (Array.isArray(v) ? v.filter((m): m is string => typeof m === 'string') : []);
      if (data.ok) update(s => ({ ...s, modelLists: { ...s.modelLists, [id]: { text: list(data.models), image: list(data.imageModels) } } }));
    } catch {
      setTests(t => ({ ...t, [id]: { busy: false, ok: false, message: 'Could not reach the app server.' } }));
    }
  };

  // Typing or pasting a key checks it shortly after, which loads its models.
  const setKey = (id: ServiceId, value: string) => {
    update(s => ({ ...s, keys: { ...s.keys, [id]: value } }));
    setTests(t => ({ ...t, [id]: undefined }));
    clearTimeout(timers.current[id]);
    if (value.trim().length >= 8) timers.current[id] = setTimeout(() => test(id, value), 900);
  };

  // Keys saved before model lists existed: load their models once.
  useEffect(() => {
    const pending = timers.current;
    const s = latest.current;
    for (const svc of SERVICES) {
      if (s.keys[svc.id] && !s.modelLists[svc.id] && svc.id !== 'pexels') pending[svc.id] = setTimeout(() => test(svc.id), 300);
    }
    return () => Object.values(pending).forEach(t => clearTimeout(t));
    // Mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Loaded models for a service, or its built-in suggestions until then. */
  const textModelsOf = (id: TextProviderId) => {
    const loaded = settings.modelLists[id]?.text;
    return loaded?.length ? loaded : getTextProvider(id).suggestions;
  };
  const imageModelsOf = (id: ImageProviderId) => {
    const loaded = settings.modelLists[id]?.image;
    return loaded?.length ? loaded : (getImageProvider(id)?.suggestions ?? []);
  };

  const ts = techStyles(isDarkMode);
  const muted = ts.muted;
  const field = ts.field;
  const inner = `${ts.inset} p-4`;
  const smallBtn = `${ts.secondaryBtn} !px-3.5`;
  const label = `block text-[12px] font-medium mb-1.5 ${ts.muted}`;

  const text = getTextProvider(settings.textProvider);
  const image = settings.imageProvider === 'none' ? undefined : getImageProvider(settings.imageProvider);
  const textKeyMissing = settings.textProvider !== 'gemini' && !settings.keys[settings.textProvider];
  const imageKeyMissing = !!image && !settings.keys[image.id];

  return (
    <Panel
      isDarkMode={isDarkMode}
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
            {textModelsOf(text.id).map(m => <option key={m} value={m} />)}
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
                {imageModelsOf(image.id).map(m => <option key={m} value={m} />)}
              </datalist>
            </>
          )}
          {imageKeyMissing && <p className="mt-2 text-xs font-semibold text-red-500">Add a {image.name} key below.</p>}
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={settings.autoSwitch}
        onClick={() => update(s => ({ ...s, autoSwitch: !s.autoSwitch }))}
        className={`${inner} mb-6 w-full flex items-center gap-3 text-left`}
      >
        <Shuffle className={`w-4 h-4 shrink-0 ${settings.autoSwitch ? 'text-brand-500' : 'text-zinc-400'}`} />
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-bold">Switch automatically when busy</span>
          <span className={`block text-xs leading-snug ${muted}`}>
            {settings.autoSwitch
              ? `When ${text.name} or its model is busy, Skairo tries its other models, then every other service with a key, so generating doesn't stop.`
              : `Only ${text.name} with the chosen model is used; when it is busy, generating stops with an error.`}
          </span>
        </span>
        <span
          aria-hidden
          className={`relative w-9 h-5 shrink-0 rounded-full transition-colors ${
            settings.autoSwitch ? 'bg-brand-600' : isDarkMode ? 'bg-night-line' : 'bg-sand-line'
          }`}
        >
          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${settings.autoSwitch ? 'left-[18px]' : 'left-0.5'}`} />
        </span>
      </button>

      <p className={`text-[13px] font-semibold mb-3 flex items-center gap-1.5 ${muted}`}>
        <KeyRound className="w-3.5 h-3.5 text-brand-500" /> API keys
        <span className={`font-normal ${ts.faint}`}>{SERVICES.filter(svc => settings.keys[svc.id]).length} of {SERVICES.length} set</span>
      </p>
      <div className="space-y-3">
        {SERVICES.map(svc => {
          const value = settings.keys[svc.id] ?? '';
          const t = tests[svc.id];
          const hasKey = !!value.trim();
          // Only a service with a key is really in use (Gemini without one falls back to the server's key, if any).
          const inUse = hasKey && (settings.textProvider === svc.id || settings.imageProvider === svc.id);
          const textInfo = TEXT_PROVIDERS.find(p => p.id === svc.id);
          const imageInfo = IMAGE_PROVIDERS.find(p => p.id === svc.id && p.defaultModel);
          const loading = t?.busy && !settings.modelLists[svc.id];
          return (
            <div key={svc.id} className={inner}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 mb-2">
                <label htmlFor={`ai-key-${svc.id}`} className="font-bold text-sm">
                  {svc.name}
                  {inUse && (
                    <span className="ml-2 align-middle px-1.5 py-0.5 rounded-md bg-brand-500/15 text-brand-500 text-[10.5px] font-medium">
                      In use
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
                <button onClick={() => test(svc.id)} disabled={!hasKey || t?.busy} className={smallBtn}>
                  {t?.busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Test
                </button>
              </div>
              {t && !t.busy && (
                <p role="status" className={`mt-2 text-[12px] flex items-start gap-1.5 ${t.ok ? 'text-emerald-600' : 'text-red-500'}`}>
                  {t.ok ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-px" /> : <XCircle className="w-3.5 h-3.5 shrink-0 mt-px" />}
                  <span className="break-words min-w-0">{t.message}</span>
                </p>
              )}
              {hasKey && (textInfo || imageInfo) && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {textInfo && (
                    <ModelPicker
                      id={`ai-default-text-${svc.id}`}
                      label="Default text model"
                      value={settings.textModels[textInfo.id] ?? ''}
                      defaultModel={textInfo.defaultModel}
                      models={textModelsOf(textInfo.id)}
                      loading={!!loading}
                      onChange={v => update(s => ({ ...s, textModels: { ...s.textModels, [textInfo.id]: v } }))}
                      className={field}
                      labelClass={label}
                    />
                  )}
                  {imageInfo && (
                    <ModelPicker
                      id={`ai-default-image-${svc.id}`}
                      label="Default picture model"
                      value={settings.imageModels[imageInfo.id] ?? ''}
                      defaultModel={imageInfo.defaultModel}
                      models={imageModelsOf(imageInfo.id)}
                      loading={!!loading}
                      onChange={v => update(s => ({ ...s, imageModels: { ...s.imageModels, [imageInfo.id]: v } }))}
                      className={field}
                      labelClass={label}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

interface PickerProps {
  id: string;
  label: string;
  /** '' = the service's default model. */
  value: string;
  defaultModel: string;
  models: string[];
  loading: boolean;
  onChange: (model: string) => void;
  className: string;
  labelClass: string;
}

/** A key's default model, from the list loaded with the key. */
function ModelPicker({ id, label, value, defaultModel, models, loading, onChange, className, labelClass }: PickerProps) {
  // A model typed in the field above, or no longer listed, stays selectable.
  const options = value && !models.includes(value) ? [value, ...models] : models;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className={`${labelClass} flex items-center gap-1.5`}>
        {label}
        {loading && <Loader2 className="w-3 h-3 animate-spin" aria-label="Loading models" />}
      </label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)} className={`${className} w-full`}>
        <option value="">Default ({defaultModel})</option>
        {options.filter(m => m !== defaultModel || value === m).map(m => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </div>
  );
}
