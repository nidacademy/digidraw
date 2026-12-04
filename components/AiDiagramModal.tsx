'use client';

import React, { useState } from 'react';
import { GalleryHorizontal, Image as ImageIcon, Languages, LayoutTemplate, Loader2, Play, Sparkles, X, Zap } from 'lucide-react';
import { OLD_EDITORIAL_TITLES } from '@/lib/diagramDesign';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import { sanitizeComposition } from '@/lib/composition';
import { composeDiagram, loadTemplateFonts } from '@/lib/composer';
import { AI_LANGUAGES, AI_LENGTHS, getAiLanguage, getAiLength, isRtl, type AiLanguageId, type AiLengthId } from '@/lib/aiOptions';
import { getVisualTemplate, withSlides } from '@/lib/visualTemplates';
import { TEMPLATES, templateElements } from '@/lib/templates';
import AiTemplatePicker, { TemplateChoice } from '@/components/AiTemplatePicker';
import { makeWalkthrough, WalkthroughError } from '@/lib/walkthrough';
import { applySlots, collectSlots } from '@/lib/templateSlots';
import { buildCourse } from '@/lib/courseBuild';
import { prepareAdaptive } from '@/lib/templateAdapt';
import type { CourseContent } from '@/lib/courseContent';
import { getImageProvider, getTextProvider } from '@/lib/aiProviders';
import {
  imageProviderChain,
  imageProviderRequest,
  loadAiSettings,
  needsKey,
  textProviderChain,
  textProviderRequest,
} from '@/lib/aiSettings';
import { fillVisuals } from '@/lib/aiImages';

interface AiDiagramModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the generated elements, laid out at the origin, and the pictures they show. */
  onInsert: (elements: ExcalidrawElement[], files?: BinaryFileData[]) => void;
  /** Opens the Visualize panel on the text typed here (visuals of a text you already have). */
  onVisualize?: (text: string) => void;
  isDarkMode: boolean;
}

/** A library template the AI fills (by title), or null for an AI style. */
/** Library templates renamed since a choice may have been saved. */
const RENAMED_BOARDS: Record<string, string> = {
  ...OLD_EDITORIAL_TITLES,
  'Youtube Template': 'Video Course Handout',
  'AWS Serverless Event-Driven System': 'Serverless Event-Driven System',
};
const findBoard = (title: unknown) => {
  if (typeof title !== 'string') return null;
  const name = RENAMED_BOARDS[title] ?? title;
  return TEMPLATES.find(t => t.title === name) ?? null;
};

/** Last template / language / length / slides, remembered per browser. */
const PREFS_KEY = 'skairo_ai_prefs_v1';

interface Prefs {
  template: string;
  language: AiLanguageId;
  length: AiLengthId;
  /** "Make slides": one frame per section. */
  slides: boolean;
  /** "Step-by-step walkthrough": an overview, then one slide per step. */
  walkthrough: boolean;
  /** Title of the library template the AI fills; null when an AI style is chosen. */
  board: string | null;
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
      walkthrough: raw.walkthrough === true,
      board: findBoard(raw.board)?.title ?? null,
    };
  } catch {
    return {
      template: 'architecture',
      language: 'auto',
      length: 'standard',
      slides: false,
      walkthrough: false,
      board: null,
    };
  }
}

function savePrefs(prefs: Prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* storage unavailable: not important */
  }
}

export default function AiDiagramModal({ isOpen, onClose, onInsert, onVisualize, isDarkMode }: AiDiagramModalProps) {
  const [prompt, setPrompt] = useState('');
  const [templateId, setTemplateId] = useState<string>(() => loadPrefs().template);
  const [language, setLanguage] = useState<AiLanguageId>(() => loadPrefs().language);
  const [length, setLength] = useState<AiLengthId>(() => loadPrefs().length);
  const [slides, setSlides] = useState<boolean>(() => loadPrefs().slides);
  const [walkthrough, setWalkthrough] = useState<boolean>(() => loadPrefs().walkthrough);
  const [boardTitle, setBoardTitle] = useState<string | null>(() => loadPrefs().board);
  const [isLoading, setIsLoading] = useState(false);
  const [stage, setStage] = useState<'text' | 'pictures'>('text');
  const [error, setError] = useState<string | null>(null);
  /** The template gallery is shown in place of the form. */
  const [picking, setPicking] = useState(false);

  if (!isOpen) return null;

  // The look comes from the template; slides or not from the switch.
  const template = withSlides(getVisualTemplate(templateId), slides);
  // Or a library template: its layout stays, the AI writes its text.
  const board = findBoard(boardTitle);
  // Read on every open: Settings may have changed since the editor mounted.
  const ai = loadAiSettings();
  const textInfo = getTextProvider(ai.textProvider);
  const textModel = textProviderRequest(ai).model;
  const pictures = imageProviderRequest(ai);
  const pictureInfo = pictures ? getImageProvider(pictures.id) : undefined;
  const missingKey = needsKey(ai);

  const current: Prefs = {
    template: templateId,
    language,
    length,
    slides,
    walkthrough,
    board: boardTitle,
  };
  /** Gallery values: "style:<id>" for an AI style, "board:<title>" for a library template. */
  const chooseTemplate = (value: string) => {
    if (value.startsWith('board:')) {
      const title = value.slice(6);
      setBoardTitle(title);
      savePrefs({ ...current, board: title });
      return;
    }
    const id = value.slice(6);
    // A template made for slides turns slides on; the switch can still turn them off.
    const next = getVisualTemplate(id).format === 'slides' ? true : slides;
    setTemplateId(id);
    setSlides(next);
    if (next) setWalkthrough(false);
    setBoardTitle(null);
    savePrefs({ ...current, template: id, slides: next, walkthrough: next ? false : walkthrough, board: null });
  };
  const chooseLanguage = (id: AiLanguageId) => {
    setLanguage(id);
    savePrefs({ ...current, language: id });
  };
  const chooseLength = (id: AiLengthId) => {
    setLength(id);
    savePrefs({ ...current, length: id });
  };
  // Slides and walkthrough are two ways of making frames: one at a time.
  const toggleSlides = () => {
    setSlides(!slides);
    if (!slides) setWalkthrough(false);
    savePrefs({ ...current, slides: !slides, walkthrough: slides ? walkthrough : false });
  };
  const toggleWalkthrough = () => {
    setWalkthrough(!walkthrough);
    if (!walkthrough) setSlides(false);
    savePrefs({ ...current, walkthrough: !walkthrough, slides: walkthrough ? slides : false });
  };
  /** The finished diagram, as a walkthrough when the switch is on (left as it is when it has no steps). */
  const finish = (elements: ExcalidrawElement[], rtl: boolean): { elements: ExcalidrawElement[]; note?: string } => {
    if (!walkthrough) return { elements };
    try {
      return { elements: makeWalkthrough(elements, { rtl }) };
    } catch (err) {
      if (!(err instanceof WalkthroughError)) throw err;
      return { elements, note: 'Added as one diagram: it has fewer than two boxes to step through.' };
    }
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
      if (board?.course) {
        // A course template: the AI plans and writes the course, the template's code draws it.
        const res = await fetch('/api/ai/course', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: textToUse,
            kind: board.course,
            language,
            length,
            providers: textProviderChain(ai),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to write the course');
        const course = data.course as CourseContent;
        // The course templates draw in Nunito: measure with it, not the fallback.
        await Promise.race([document.fonts.load('20px "Nunito"', `Aa ب ${textToUse.slice(0, 40)}`).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
        onInsert(buildCourse(course, !!data.rtl));
        setPrompt('');
        onClose();
        return;
      }

      // Story walkthroughs are scenes of one diagram, like walkthrough decks: they keep the slot fill.
      const adaptive = board && board.category !== 'Story walkthroughs' ? prepareAdaptive(templateElements(board)) : null;
      if (board && adaptive) {
        // The template's structure follows the content: the AI plans the pages and
        // how many items each list needs, and the template is rebuilt to that plan.
        const res = await fetch('/api/ai/adapt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: textToUse,
            template: { title: board.title, category: board.category, description: board.description },
            outline: adaptive.outline,
            language,
            length,
            providers: textProviderChain(ai),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to write the template');
        const done = finish(adaptive.build(data.pages ?? []), isRtl(language, textToUse));
        onInsert(done.elements);
        if (done.note) {
          setError(done.note);
          return;
        }
        setPrompt('');
        onClose();
        return;
      }

      if (board) {
        // Walkthrough decks: the template as on the Templates screen, its text rewritten about the subject.
        const base = templateElements(board);
        const plan = collectSlots(base);
        const res = await fetch('/api/ai/fill', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: textToUse,
            template: {
              title: board.title,
              category: board.category,
              description: board.description,
            },
            groups: plan.groups,
            language,
            providers: textProviderChain(ai),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to fill the template');
        const done = finish(applySlots(base, plan, data.slots ?? {}), isRtl(language, textToUse));
        onInsert(done.elements);
        if (done.note) {
          setError(done.note);
          return;
        }
        setPrompt('');
        onClose();
        return;
      }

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
          onInsert(finish(elements, rtl).elements, files);
          setError(`The diagram was added, but ${filled.failed} picture${filled.failed > 1 ? 's' : ''} could not be made: ${filled.error}`);
          return;
        }
      }
      const done = finish(elements, rtl);
      onInsert(done.elements, files);
      if (done.note) {
        setError(done.note);
        return;
      }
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
        className={`w-full ${picking ? 'max-w-4xl' : 'max-w-xl'} max-h-[calc(100vh-2rem)] overflow-y-auto rounded-2xl shadow-2xl border p-6 relative ${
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

        {picking ? (
          <AiTemplatePicker
            value={board ? `board:${board.title}` : `style:${templateId}`}
            onPick={v => {
              chooseTemplate(v);
              setPicking(false);
            }}
            onBack={() => setPicking(false)}
            isDarkMode={isDarkMode}
          />
        ) : (
          <>
            <div className="flex items-center space-x-2.5 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-white shadow-md">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold">Generate with AI</h2>
                <p className="text-xs text-zinc-400">
                  {board
                    ? 'Describe your subject: the AI writes it into this template'
                    : 'Describe your subject: the AI plans the diagram, the template sets the look'}
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="ai-template" className={label}>
                  <LayoutTemplate className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
                  Template
                </label>
                <TemplateChoice
                  value={board ? `board:${board.title}` : `style:${templateId}`}
                  onOpen={() => setPicking(true)}
                  disabled={isLoading}
                  isDarkMode={isDarkMode}
                />
                <p className="mt-1.5 text-[11px] text-zinc-400 leading-snug">
                  {board?.course
                    ? `${board.description} The AI plans the course around your subject: how many pages, and which parts each needs (terms, tables, screenshots, trees, steps, examples). This template's code draws it in its own style.`
                    : board
                    ? board.category === 'Story walkthroughs' || /step by step/i.test(board.title)
                      ? `${board.description} The AI writes every scene of this walkthrough about your subject; its diagram, scenes and colours stay as they are.`
                      : `${board.description} The AI adapts this template to your subject: where it has lists, columns or tables, it decides how many items each needs, and it writes every text. The look stays the template's.`
                    : `${template.description}. The AI chooses the structure; the style sets colours, shapes and fonts.`}
                </p>
                {!board && (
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
                )}
                {!board?.course && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={walkthrough}
                  onClick={toggleWalkthrough}
                  disabled={isLoading}
                  className={`mt-2 w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                    isDarkMode ? 'border-night-line hover:bg-night-3' : 'border-sand-line hover:bg-cream'
                  }`}
                >
                  <Play className={`w-4 h-4 shrink-0 ${walkthrough ? 'text-brand-500' : 'text-zinc-400'}`} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold">Step-by-step walkthrough</span>
                    <span className="block text-[11px] text-zinc-400 leading-snug">
                      {walkthrough
                        ? 'An overview, then one slide per step that lights up the next part. Press Present to play it.'
                        : 'Reveal the diagram one step at a time when presenting'}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={`relative w-9 h-5 shrink-0 rounded-full transition-colors ${
                      walkthrough ? 'bg-brand-600' : isDarkMode ? 'bg-night-line' : 'bg-sand-line'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${walkthrough ? 'left-[18px]' : 'left-0.5'}`}
                    />
                  </span>
                </button>
                )}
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
                {(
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
                )}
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
                  placeholder={
                    board
                      ? `Your subject, e.g. ${board.category === 'Course' ? 'a course on Notion for beginners: what it is, pricing, the interface and how to use it' : 'our new mobile app launch'}`
                      : template.placeholder
                  }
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

              {error && <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-xs">{error}</div>}

              <div className="flex items-center justify-end space-x-2 pt-2">
                {isLoading && (
                  <span className="mr-auto text-xs text-zinc-400" role="status">
                    {stage === 'pictures'
                      ? `Adding pictures with ${pictureInfo?.name ?? 'the picture service'}…`
                      : board
                        ? `Writing “${board.title}”, this can take up to a minute…`
                        : length === 'short'
                          ? 'Writing your board…'
                          : 'Writing a full board, this can take up to a minute…'}
                  </span>
                )}
                {onVisualize && !isLoading && (
                  <button
                    onClick={() => {
                      onClose();
                      onVisualize(prompt);
                    }}
                    title="Already have the text? See it as six ready-made visuals"
                    className="mr-auto flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium text-brand-600 hover:bg-brand-500/10 transition-colors"
                  >
                    <Zap className="w-4 h-4" />
                    Visualize my text
                  </button>
                )}
                <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium hover:bg-brand-500/10 transition-colors">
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
          </>
        )}
      </div>
    </div>
  );
}
