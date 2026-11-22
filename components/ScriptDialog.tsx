'use client';

/**
 * AI Script: speaker notes for the slides (frames) of the board, a new video
 * storyboard from a topic, and "My style", a style guide learned from the
 * user's own scripts that every script can follow. Mounted only while open.
 */
import { useEffect, useMemo, useState } from 'react';
import { CaptureUpdateAction } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { ExcalidrawImperativeAPI } from '@excalidraw/excalidraw/types';
import { Clapperboard, Languages, Loader2, Mic, PenTool, ScrollText, Sparkles, X } from 'lucide-react';
import { AI_LANGUAGES, type AiLanguageId } from '@/lib/aiOptions';
import { SCRIPT_LENGTHS, type SlideNote, type Storyboard } from '@/lib/aiScript';
import { getTextProvider } from '@/lib/aiProviders';
import { loadAiSettings, needsKey, textProviderRequest } from '@/lib/aiSettings';
import { countWords, getNotes, nextSlideNumber, orderSlides, slideName, slideText, speakSeconds, withNotes } from '@/lib/slides';
import { buildStoryboard } from '@/lib/storyboard';

type Tab = 'notes' | 'storyboard' | 'style';

interface Prefs {
  language: AiLanguageId;
  seconds: number;
  useStyle: boolean;
}

const PREFS_KEY = 'skairo_script_prefs_v1';
const STYLE_KEY = 'skairo_script_style_v1';

function loadPrefs(): Prefs {
  const d: Prefs = { language: 'auto', seconds: 60, useStyle: true };
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return {
      language: AI_LANGUAGES.some(l => l.id === p.language) ? p.language : d.language,
      seconds: SCRIPT_LENGTHS.some(l => l.seconds === p.seconds) ? p.seconds : d.seconds,
      useStyle: typeof p.useStyle === 'boolean' ? p.useStyle : d.useStyle,
    };
  } catch {
    return d;
  }
}
const savePrefs = (p: Prefs) => {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {}
};
const loadStyle = () => {
  try {
    return localStorage.getItem(STYLE_KEY) || '';
  } catch {
    return '';
  }
};
const saveStyle = (s: string) => {
  try {
    if (s.trim()) localStorage.setItem(STYLE_KEY, s);
    else localStorage.removeItem(STYLE_KEY);
  } catch {}
};

const formatTime = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ''}`.trim());
const rtlText = (t: string) => /[؀-ۿ]/.test(t);

interface ScriptDialogProps {
  api: ExcalidrawImperativeAPI;
  boardTitle: string;
  isDarkMode: boolean;
  onClose: () => void;
  onInsert: (elements: ExcalidrawElement[]) => void;
}

export default function ScriptDialog({ api, boardTitle, isDarkMode, onClose, onInsert }: ScriptDialogProps) {
  // The slides as they are when the dialog opens.
  const slides = useMemo(() => orderSlides(api.getSceneElements()), [api]);
  const [tab, setTab] = useState<Tab>(slides.length ? 'notes' : 'storyboard');
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [style, setStyle] = useState(loadStyle);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => Object.fromEntries(slides.map(s => [s.id, getNotes(s)])));
  const [topic, setTopic] = useState('');
  const [samples, setSamples] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  // Esc closes the dialog, like the close button (and before Excalidraw sees the key).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ai = loadAiSettings();
  const textInfo = getTextProvider(ai.textProvider);
  const missingKey = needsKey(ai);

  const update = (p: Partial<Prefs>) => {
    const next = { ...prefs, ...p };
    setPrefs(next);
    savePrefs(next);
  };

  const dirty = slides.some(s => (drafts[s.id] ?? '') !== getNotes(s));
  const totalWords = slides.reduce((n, s) => n + countWords(drafts[s.id] ?? ''), 0);
  const totalSeconds = slides.reduce((n, s) => n + speakSeconds(drafts[s.id] ?? ''), 0);

  const ask = async (body: Record<string, unknown>) => {
    if (missingKey) throw new Error(`Add your ${textInfo.name} key in Settings → AI integration first.`);
    const res = await fetch('/api/ai/script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...body,
        language: prefs.language,
        seconds: prefs.seconds,
        board: boardTitle,
        style: prefs.useStyle ? style : '',
        provider: textProviderRequest(ai),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
    return data;
  };

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setSaved('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  const writeNotes = () =>
    run(async () => {
      const scene = api.getSceneElements();
      const data = await ask({
        mode: 'notes',
        slides: slides.map((s, i) => ({ id: s.id, title: slideName(s, i), text: slideText(scene, s) })),
      });
      const notes = (data?.notes ?? []) as SlideNote[];
      if (!notes.length) throw new Error('The AI wrote no notes. Please try again.');
      setDrafts(d => ({ ...d, ...Object.fromEntries(notes.map(n => [n.id, n.text])) }));
    });

  const saveNotes = () => {
    const changed = Object.fromEntries(slides.filter(s => (drafts[s.id] ?? '') !== getNotes(s)).map(s => [s.id, drafts[s.id] ?? '']));
    api.updateScene({
      elements: withNotes(api.getSceneElementsIncludingDeleted(), changed),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    onClose();
  };

  const makeStoryboard = () =>
    run(async () => {
      const data = await ask({ mode: 'storyboard', topic });
      const board = data?.storyboard as Storyboard | undefined;
      if (!board?.scenes?.length) throw new Error('The AI wrote no scenes. Try rephrasing the topic.');
      const rtl = prefs.language === 'ar' || (prefs.language === 'auto' && rtlText(topic + board.title));
      onInsert(buildStoryboard(board, { rtl, firstNumber: nextSlideNumber(api.getSceneElements()) }));
      onClose();
    });

  const learnStyle = () =>
    run(async () => {
      const data = await ask({ mode: 'style', samples });
      const guide = String(data?.guide ?? '');
      if (!guide) throw new Error('The AI wrote no style guide. Try longer samples.');
      setStyle(guide);
      saveStyle(guide);
      update({ useStyle: true });
      setSaved('Style guide saved. New scripts will follow it.');
    });

  const label = 'block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-1.5';
  const field = isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-cream border-sand-line text-ink';
  const input = `w-full p-3 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 ${field}`;
  const card = isDarkMode ? 'border-night-line bg-night-3/40' : 'border-sand-line bg-cream/60';

  const TABS: { id: Tab; name: string; icon: typeof Mic }[] = [
    { id: 'notes', name: 'Speaker notes', icon: Mic },
    { id: 'storyboard', name: 'New storyboard', icon: Clapperboard },
    { id: 'style', name: 'My style', icon: PenTool },
  ];

  const options = (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
      <div>
        <label htmlFor="script-language" className={label}>
          <Languages className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
          Language
        </label>
        <select
          id="script-language"
          value={prefs.language}
          onChange={e => update({ language: e.target.value as AiLanguageId })}
          disabled={busy}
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
        <span className={label}>Talk time</span>
        <div className={`flex h-10 p-1 rounded-xl border ${field}`} role="radiogroup" aria-label="Talk time">
          {SCRIPT_LENGTHS.map(l => (
            <button
              key={l.seconds}
              role="radio"
              aria-checked={prefs.seconds === l.seconds}
              onClick={() => update({ seconds: l.seconds })}
              disabled={busy}
              className={`px-2.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${
                prefs.seconds === l.seconds ? 'bg-brand-600 text-white' : 'hover:bg-brand-500/10'
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>
      </div>
      <label className={`sm:col-span-2 flex items-center gap-2 text-sm ${style ? '' : 'opacity-50'}`}>
        <input
          type="checkbox"
          checked={!!style && prefs.useStyle}
          disabled={!style || busy}
          onChange={e => update({ useStyle: e.target.checked })}
          className="accent-brand-600"
        />
        Write in my style
        {!style && (
          <button onClick={() => setTab('style')} className="text-brand-500 hover:underline text-xs">
            (teach it your style first)
          </button>
        )}
      </label>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4">
      <div
        role="dialog"
        aria-label="AI Script"
        className={`w-full max-w-2xl h-[min(760px,calc(100vh-2rem))] flex flex-col rounded-2xl shadow-2xl border relative ${
          isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
        }`}
      >
        <button onClick={onClose} aria-label="Close" className="absolute top-4 right-4 p-1.5 rounded-lg hover:bg-brand-500/10 transition-colors">
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 pb-0">
          <div className="flex items-center space-x-2.5 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-600 to-brand-400 flex items-center justify-center text-white shadow-md">
              <ScrollText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">AI Script</h2>
              <p className="text-xs text-zinc-400">What to say over your slides, or a new video planned scene by scene</p>
            </div>
          </div>
          <div className={`flex gap-1 border-b ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`} role="tablist">
            {TABS.map(t => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setError('');
                  setSaved('');
                }}
                disabled={busy}
                className={`flex items-center gap-1.5 px-3 py-2 -mb-px border-b-2 text-sm font-semibold transition-colors ${
                  tab === t.id ? 'border-brand-500 text-brand-500' : 'border-transparent text-zinc-400 hover:text-current'
                }`}
              >
                <t.icon className="w-4 h-4" />
                {t.name}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto min-h-0 flex-1">
          {tab === 'notes' &&
            (slides.length ? (
              <>
                {options}
                <div className="space-y-2.5">
                  {slides.map((s, i) => {
                    const text = drafts[s.id] ?? '';
                    return (
                      <div key={s.id} className={`p-3 rounded-xl border ${card}`}>
                        <div className="flex items-center gap-2 mb-1.5 text-sm">
                          <span className="w-6 h-6 rounded-full bg-brand-500/15 text-brand-500 text-xs font-bold flex items-center justify-center shrink-0">
                            {i + 1}
                          </span>
                          <span className="font-semibold truncate" dir="auto">
                            {slideName(s, i)}
                          </span>
                          <span className="ml-auto text-xs text-zinc-400 tabular-nums whitespace-nowrap">
                            {text ? `${countWords(text)} words · ~${formatTime(speakSeconds(text))}` : 'no notes'}
                          </span>
                        </div>
                        <textarea
                          value={text}
                          onChange={e => setDrafts(d => ({ ...d, [s.id]: e.target.value }))}
                          placeholder="What you'll say on this slide…"
                          dir={rtlText(text) ? 'rtl' : 'auto'}
                          rows={text ? Math.min(8, Math.max(2, Math.ceil(text.length / 80))) : 2}
                          disabled={busy}
                          className={`${input} resize-y`}
                        />
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-zinc-400">
                  Total: {totalWords} words · about {formatTime(totalSeconds)} of talking. While presenting, press{' '}
                  <kbd className="px-1 rounded border border-current/30">N</kbd> to show the notes.
                </p>
              </>
            ) : (
              <div className={`p-5 rounded-xl border text-sm space-y-2 ${card}`}>
                <p className="font-semibold">This board has no slides yet.</p>
                <p className="text-zinc-400">
                  Speaker notes go with slides. Draw frames around sections (press F) to make slides, or plan a new video in the{' '}
                  <button onClick={() => setTab('storyboard')} className="text-brand-500 hover:underline">
                    New storyboard
                  </button>{' '}
                  tab.
                </p>
              </div>
            ))}

          {tab === 'storyboard' && (
            <>
              <div>
                <label htmlFor="script-topic" className={label}>
                  Topic
                </label>
                <textarea
                  id="script-topic"
                  value={topic}
                  onChange={e => setTopic(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && topic.trim() && !busy) makeStoryboard();
                  }}
                  placeholder="e.g. How vaccines teach the body to fight a virus, for teenagers"
                  dir={rtlText(topic) ? 'rtl' : 'auto'}
                  rows={3}
                  disabled={busy}
                  className={`${input} resize-none`}
                />
              </div>
              {options}
              <p className="text-xs text-zinc-400">
                Adds one frame per scene with a picture area, the narration and its length. The narration also becomes each slide&apos;s speaker
                notes, so you can present the storyboard to rehearse.
              </p>
            </>
          )}

          {tab === 'style' && (
            <>
              <div>
                <label htmlFor="script-samples" className={label}>
                  Your scripts
                </label>
                <textarea
                  id="script-samples"
                  value={samples}
                  onChange={e => setSamples(e.target.value)}
                  placeholder={'Paste 3–5 scripts you wrote (or that you like), separated by a line with ---\n\nThe AI learns how you write (tone, hooks, rhythm, endings), not what you wrote about.'}
                  dir={rtlText(samples) ? 'rtl' : 'auto'}
                  rows={6}
                  disabled={busy}
                  className={`${input} resize-y`}
                />
                <div className="mt-1 text-xs text-zinc-400 tabular-nums">
                  {countWords(samples)} words{samples.trim().length < 200 ? ' · paste a bit more to start' : ''}
                </div>
              </div>
              <div>
                <label htmlFor="script-style" className={label}>
                  Style guide {style ? '' : '(none yet)'}
                </label>
                <textarea
                  id="script-style"
                  value={style}
                  onChange={e => {
                    setStyle(e.target.value);
                    saveStyle(e.target.value);
                  }}
                  placeholder="Your style guide appears here. You can also write or edit it yourself."
                  dir={rtlText(style) ? 'rtl' : 'auto'}
                  rows={style ? 10 : 3}
                  disabled={busy}
                  className={`${input} resize-y font-mono text-xs`}
                />
                {style && (
                  <button
                    onClick={() => {
                      setStyle('');
                      saveStyle('');
                    }}
                    className="mt-1 text-xs text-zinc-400 hover:text-red-500"
                  >
                    Delete style guide
                  </button>
                )}
              </div>
            </>
          )}

          {error && <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-500 rounded-xl text-xs">{error}</div>}
          {saved && <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 rounded-xl text-xs">{saved}</div>}
        </div>

        <div className={`flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`}>
          <span className={`mr-auto text-xs ${missingKey ? 'text-red-500' : 'text-zinc-400'}`} role="status">
            {busy ? (
              tab === 'style' ? 'Reading your scripts…' : 'Writing the script, this can take up to a minute…'
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />
                {textInfo.name}
                {missingKey && ' · no key yet (Settings → AI integration)'}
              </>
            )}
          </span>
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-medium hover:bg-brand-500/10 transition-colors">
            {tab === 'notes' && dirty ? 'Discard' : 'Close'}
          </button>
          {tab === 'notes' && slides.length > 0 && (
            <>
              <button
                onClick={writeNotes}
                disabled={busy}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl border text-sm font-semibold disabled:opacity-50 transition-colors ${
                  isDarkMode ? 'border-night-line hover:bg-night-3' : 'border-sand-line hover:bg-cream'
                }`}
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {totalWords ? 'Rewrite with AI' : 'Write with AI'}
              </button>
              <button
                onClick={saveNotes}
                disabled={busy || !dirty}
                className="px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold shadow-md transition-all"
              >
                Save notes
              </button>
            </>
          )}
          {tab === 'storyboard' && (
            <button
              onClick={makeStoryboard}
              disabled={busy || !topic.trim()}
              className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold shadow-md transition-all"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Clapperboard className="w-4 h-4" />}
              {busy ? 'Planning…' : 'Make storyboard'}
            </button>
          )}
          {tab === 'style' && (
            <button
              onClick={learnStyle}
              disabled={busy || samples.trim().length < 200}
              className="flex items-center gap-2 px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold shadow-md transition-all"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <PenTool className="w-4 h-4" />}
              {style ? 'Learn again' : 'Learn my style'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
