'use client';

import React, { useState } from 'react';
import { FileText, GalleryHorizontal, Image as ImageIcon, Languages, Loader2, Map as MapIcon, Network, Sparkles, Square, X } from 'lucide-react';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import { sanitizeComposition } from '@/lib/composition';
import { composeDiagram, loadTemplateFonts } from '@/lib/composer';
import { AI_LANGUAGES, AI_LENGTHS, getAiLanguage, getAiLength, isRtl, type AiLanguageId, type AiLengthId } from '@/lib/aiOptions';
import { getVisualTemplate, VISUAL_TEMPLATES, withSlides, type VisualTemplate } from '@/lib/visualTemplates';
import { getImageProvider, getTextProvider } from '@/lib/aiProviders';
import { imageProviderChain, imageProviderRequest, loadAiSettings, needsKey, textProviderChain, textProviderRequest } from '@/lib/aiSettings';
import { fillVisuals } from '@/lib/aiImages';

interface AiDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the generated elements, laid out at the origin, and the pictures they show. */
  onInsert: (elements: ExcalidrawElement[], files?: BinaryFileData[]) => void;
  isDarkMode: boolean;
}

const TEMPLATE_ICONS: Record<VisualTemplate['icon'], React.ElementType> = {
  network: Network,
  map: MapIcon,
  page: FileText,
  slides: GalleryHorizontal,
  minimal: Square,
};

/** Last template / language / length / slides, remembered per browser. */
const PREFS_KEY = 'skairo_ai_prefs_v1';

interface Prefs {
  template: string;
  language: AiLanguageId;
  length: AiLengthId;
  /** "Make slides": one frame per section. */
  slides: boolean;
}

function loadPrefs(): Prefs {
  try {
    const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    const template = getVisualTemplate(raw.template);
    return {
      template: template.id,
      language: getAiLanguage(raw.language),
      length: getAiLength(raw.length),
      // Saved before the switch existed: slides only with the slides template, as before.
      slides: typeof raw.slides === 'boolean' ? raw.slides : template.format === 'slides',
    };
  } catch {
    return { template: 'architecture', language: 'auto', length: 'standard', slides: false };
  }
}

function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable: not important */
  }
}

export default function AiDiagramModal({ isOpen, onClose, onInsert, isDarkMode }: AiDiagramModalProps) {
  const [prompt, setPrompt] = useState('');
  const [templateId, setTemplateId] = useState<string>(() => loadPrefs().template);
  const [language, setLanguage] = useState<AiLanguageId>(() => loadPrefs().language);
  const [length, setLength] = useState<AiLengthId>(() => loadPrefs().length);
  const [slides, setSlides] = useState<boolean>(() => loadPrefs().slides);
  const [isLoading, setIsLoading] = useState(false);
  const [stage, setStage] = useState<'text' | 'pictures'>('text');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  // The look comes from the template; slides or not from the switch.
  const template = withSlides(getVisualTemplate(templateId), slides);
  // Read on every open: Settings may have changed since the editor mounted.
  const ai = loadAiSettings();
  const textInfo = getTextProvider(ai.textProvider);
  const textModel = textProviderRequest(ai).model;
  const pictures = imageProviderRequest(ai);
  const pictureInfo = pictures ? getImageProvider(pictures.id) : undefined;
  const missingKey = needsKey(ai);

  const current: Prefs = { template: templateId, language, length, slides };
  const chooseTemplate = (id: string) => {
    // A template made for slides turns slides on; the switch can still turn them off.
    const next = getVisualTemplate(id).format === 'slides' ? true : slides;
    setTemplateId(id);
    setSlides(next);
    savePrefs({ ...current, template: id, slides: next });
  };
  const chooseLanguage = (id: AiLanguageId) => {
    setLanguage(id);
    savePrefs({ ...current, language: id });
  };
  const chooseLength = (id: AiLengthId) => {
    setLength(id);
    savePrefs({ ...current, length: id });
  };
  const toggleSlides = () => {
    setSlides(!slides);
    savePrefs({ ...current, slides: !slides });
  };

  const handleGenerate = async (targetPrompt?: string) => {
    const textToUse = targetPrompt || prompt;
    if (!textToUse.trim()) return;

    if (missingKey) {
      setError(`Add your ${textInfo.name} key in Settings → AI integration first.`);
      return;
    }

    setIsLoading(true);
    setStage('text');
    setError(null);

    try {
      const res = await fetch('/api/ai/diagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: textToUse,
          template: template.id,
          language,
          length,
          // With auto switch: the other models and services to try when the first is busy.
          providers: textProviderChain(ai),
          images: !!pictures,
          slides,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate diagram');
      }

      // The model chose the structure; the template decides the look.
      const composition = sanitizeComposition(data);
      const rtl = isRtl(language, textToUse);
      await loadTemplateFonts(template, `${composition.title} ${textToUse.slice(0, 80)}`);
      let elements: ExcalidrawElement[] = composeDiagram(composition, template, rtl);
      if (!elements.length) {
        setError('Nothing was generated. Try a different description.');
        return;
      }
      let files: BinaryFileData[] = [];
      if (pictures) {
        setStage('pictures');
        const filled = await fillVisuals(elements, composition, imageProviderChain(ai) ?? [pictures]);
        elements = filled.elements;
        files = filled.files;
        // A board without some pictures is still useful: insert it and say why.
        if (filled.failed) {
          onInsert(elements, files);
          setError(`The diagram was added, but ${filled.failed} picture${filled.failed > 1 ? 's' : ''} could not be made: ${filled.error}`);
          return;
        }
      }
      onInsert(elements, files);
      setPrompt('');
      onClose();
    } catch (err) {
      // Shown in the dialog; no console noise for expected failures (e.g. no API key).
      setError(err instanceof Error && err.message ? err.message : 'Error generating diagram');
    } finally {
      setIsLoading(false);
    }
  };

  const label = 'block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5';
  const field = isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-cream border-sand-line text-ink';
  const rtlPrompt = /[؀-ۿ]/.test(prompt);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div
        role="dialog"
        aria-label="Generate with AI"
        className={`w-full max-w-xl max-h-[calc(100vh-2rem)] overflow-y-auto rounded-2xl shadow-2xl border p-6 relative ${
          isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
        }`}
      >
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-brand-500/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center space-x-2.5 mb-5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-white shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Generate with AI</h2>
            <p className="text-xs text-zinc-400">Describe your subject: the AI plans the diagram, the template sets the look</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <span className={label}>Template</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {VISUAL_TEMPLATES.map(t => {
                const Icon = TEMPLATE_ICONS[t.icon];
                const active = t.id === templateId;
                return (
                  <button
                    key={t.id}
                    onClick={() => chooseTemplate(t.id)}
                    disabled={isLoading}
                    aria-pressed={active}
                    className={`text-left p-3 rounded-xl border transition-colors ${
                      active
                        ? 'border-brand-500 bg-brand-500/10 ring-1 ring-brand-500'
                        : isDarkMode
                          ? 'border-night-line hover:bg-night-3'
                          : 'border-sand-line hover:bg-cream'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-brand-500' : 'text-zinc-400'}`} />
                    <div className="text-sm font-bold">{t.name}</div>
                    <div className="text-[11px] text-zinc-400 leading-snug">{t.description}</div>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={slides}
              onClick={toggleSlides}
              disabled={isLoading}
              className={`mt-2 w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                isDarkMode ? 'border-night-line hover:bg-night-3' : 'border-sand-line hover:bg-cream'
              }`}
            >
              <GalleryHorizontal className={`w-4 h-4 shrink-0 ${slides ? 'text-brand-500' : 'text-zinc-400'}`} />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold">Make slides</span>
                <span className="block text-[11px] text-zinc-400 leading-snug">
                  {slides
                    ? 'One 16:9 frame per section, plus an intro and a summary, ready to present'
                    : 'One diagram on the board, no frames'}
                </span>
              </span>
              <span
                aria-hidden
                className={`relative w-9 h-5 shrink-0 rounded-full transition-colors ${
                  slides ? 'bg-brand-600' : isDarkMode ? 'bg-night-line' : 'bg-sand-line'
                }`}
              >
                <span
                  className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${slides ? 'left-[18px]' : 'left-0.5'}`}
                />
              </span>
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div>
              <label htmlFor="ai-language" className={label}>
                <Languages className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
                Language
              </label>
              <select
                id="ai-language"
                value={language}
                onChange={e => chooseLanguage(e.target.value as AiLanguageId)}
                disabled={isLoading}
                className={`w-full h-10 px-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 ${field}`}
              >
                {AI_LANGUAGES.map(l => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className={label}>Length</span>
              <div className={`flex h-10 p-1 rounded-xl border ${field}`} role="radiogroup" aria-label="Length">
                {AI_LENGTHS.map(l => (
                  <button
                    key={l.id}
                    role="radio"
                    aria-checked={length === l.id}
                    onClick={() => chooseLength(l.id)}
                    disabled={isLoading}
                    className={`px-3 rounded-lg text-sm font-semibold transition-colors ${
                      length === l.id ? 'bg-brand-600 text-white' : 'hover:bg-brand-500/10'
                    }`}
                  >
                    {l.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="ai-prompt" className={label}>
              Description
            </label>
            <textarea
              id="ai-prompt"
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleGenerate();
              }}
              placeholder={template.placeholder}
              dir={rtlPrompt ? 'rtl' : 'auto'}
              rows={3}
              className={`w-full p-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 resize-none ${field}`}
            />
          </div>

          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${missingKey ? 'text-red-500' : 'text-zinc-400'}`}>
            <span>
              <Sparkles className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
              {textInfo.name} · {textModel}
              {missingKey && ' · no key yet'}
            </span>
            <span>
              <ImageIcon className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
              {pictureInfo ? `Pictures: ${pictureInfo.name}` : 'No pictures'}
            </span>
            <span className="text-zinc-400">Change in Settings → AI integration</span>
          </div>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-xs">{error}</div>
          )}

          <div className="flex items-center justify-end space-x-2 pt-2">
            {isLoading && (
              <span className="mr-auto text-xs text-zinc-400" role="status">
                {stage === 'pictures'
                  ? `Adding pictures with ${pictureInfo?.name ?? 'the picture service'}…`
                  : length === 'short'
                    ? 'Writing your board…'
                    : 'Writing a full board, this can take up to a minute…'}
              </span>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-medium hover:bg-brand-500/10 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => handleGenerate()}
              disabled={isLoading || !prompt.trim()}
              className="flex items-center space-x-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold shadow-md transition-all"
            >
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{isLoading ? 'Generating…' : 'Generate'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
