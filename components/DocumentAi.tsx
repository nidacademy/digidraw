'use client';

/**
 * Documents' AI: write or rewrite text in the open document, through the same
 * route as the board's AI Pen (/api/ai/write, with `surface: 'document'`), so it
 * uses the AI services, models and auto switch from Settings.
 *
 * With text selected: the AI Pen's quick actions (rewrite it, or add below it).
 * With nothing selected: document actions (continue, outline, brainstorm…)
 * at the cursor. The answer is inserted as one undo step and stays selected.
 */
import React, { useEffect, useRef, useState } from 'react';
import type { Editor, JSONContent } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import { ImagePlus, Loader2, Send, Sparkles, X } from 'lucide-react';
import {
  DOC_LENGTHS,
  PEN_PRESETS_DOC,
  PEN_PRESETS_TEXT,
  presetPrompt,
  type PenBlock,
  type PenLength,
  type PenModeChoice,
  type PenPreset,
} from '@/lib/aiPen';
import { getTextProvider } from '@/lib/aiProviders';
import { imageProviderChain, loadAiSettings, needsKey, textProviderChain } from '@/lib/aiSettings';

/** Documents keep their own length (much longer than the board's AI Pen). */
const LENGTH_KEY = 'skairo_doc_ai_length';
/** Text around the cursor sent as context (the route accepts up to 8,000 characters). */
const CONTEXT_BEFORE = 6000;
const CONTEXT_AFTER = 1500;
const ORDER: PenLength[] = DOC_LENGTHS.map(l => l.id);

const readLength = (): PenLength => {
  try {
    const v = localStorage.getItem(LENGTH_KEY);
    return DOC_LENGTHS.some(l => l.id === v) ? (v as PenLength) : 'medium';
  } catch {
    return 'medium';
  }
};

const hasArabic = (s: string) => /[؀-ۿ]/.test(s);

/* ----------------------- answer → document content ----------------------- */

const text = (t: string): JSONContent[] => (t ? [{ type: 'text', text: t }] : []);
const bold = (t: string): JSONContent => ({ type: 'text', text: t, marks: [{ type: 'bold' }] });
const para = (content: JSONContent[]): JSONContent => ({ type: 'paragraph', content });
/** A paragraph block may hold several paragraphs separated by blank lines. */
const paragraphs = (t: string) => t.split(/\n+/).map(s => s.trim()).filter(Boolean).map(s => para(text(s)));

function blocksToContent(blocks: PenBlock[], asTasks: boolean): JSONContent[] {
  const out: JSONContent[] = [];
  const list = (type: 'bulletList' | 'orderedList', items: JSONContent[][]): JSONContent =>
    asTasks && type === 'bulletList'
      ? { type: 'taskList', content: items.map(c => ({ type: 'taskItem', attrs: { checked: false }, content: [para(c)] })) }
      : { type, content: items.map(c => ({ type: 'listItem', content: [para(c)] })) };
  for (const b of blocks) {
    switch (b.type) {
      case 'heading':
        // The heading is bold already: its highlighted `term` stays plain here.
        out.push({ type: 'heading', attrs: { level: 2 }, content: text(b.text) });
        break;
      case 'paragraph':
        out.push(...paragraphs(b.text));
        break;
      case 'bullets':
        out.push(list('bulletList', b.items.map(text)));
        break;
      case 'numbered':
        out.push(list('orderedList', b.items.map(text)));
        break;
      case 'definition':
        out.push(para([bold(b.term), ...text(`: ${b.text}`)]));
        break;
      case 'cards':
        out.push(list('bulletList', b.items.map(c => [bold(c.title), ...text(c.text ? `: ${c.text}` : '')])));
        break;
    }
  }
  return out;
}

/** Plain text of a document range, blocks separated by newlines. */
const textBetween = (editor: Editor, from: number, to: number) => editor.state.doc.textBetween(from, to, '\n', ' ').trim();

/* --------------------------------- panel --------------------------------- */

/** Where a panel opened from the AI Pen sits (viewport px); without it, it hangs under the toolbar. */
export interface PanelAnchor {
  top: number;
  left: number;
}

const anchorStyle = (a?: PanelAnchor): React.CSSProperties | undefined => (a ? { position: 'fixed', top: a.top, left: a.left } : undefined);

interface Props {
  editor: Editor;
  isDarkMode: boolean;
  docTitle: string;
  onClose: () => void;
  anchor?: PanelAnchor;
  /** A quick action (preset id) to run as soon as the panel opens: the AI Pen's buttons. */
  autoPreset?: string;
}

export default function DocumentAi({ editor, isDarkMode, docTitle, onClose, anchor, autoPreset }: Props) {
  const [prompt, setPrompt] = useState('');
  const [length, setLength] = useState<PenLength>(readLength);
  const [busy, setBusy] = useState<string | null>(null); // label of the running action
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // The selection when the panel opened decides the actions (the textarea takes the focus).
  const [sel] = useState(() => {
    const { from, to, empty } = editor.state.selection;
    return { from, to, empty, text: empty ? '' : textBetween(editor, from, to) };
  });
  const hasSelection = !!sel.text;
  const presets: (PenPreset & { tasks?: boolean; minLength?: PenLength })[] = hasSelection ? PEN_PRESETS_TEXT : PEN_PRESETS_DOC;
  const provider = getTextProvider(loadAiSettings().textProvider).name;

  useEffect(() => {
    inputRef.current?.focus();
    return () => abortRef.current?.abort();
  }, []);

  const chooseLength = (l: PenLength) => {
    setLength(l);
    try {
      localStorage.setItem(LENGTH_KEY, l);
    } catch {
      /* ignore */
    }
  };

  /** Ask the AI and put its answer into the document. */
  const run = async (instruction: string, mode: PenModeChoice, format: PenPreset['format'], label: string, asTasks = false, minLength?: PenLength) => {
    if (busy) return;
    if (!instruction.trim()) {
      setError('Write what the AI should do, or pick an action.');
      return;
    }
    const ai = loadAiSettings();
    if (needsKey(ai)) {
      setError(`Add your ${getTextProvider(ai.textProvider).name} key in Settings → AI integration.`);
      return;
    }
    const size = editor.state.doc.content.size;
    const before = textBetween(editor, Math.max(0, sel.from - CONTEXT_BEFORE * 2), sel.from).slice(-CONTEXT_BEFORE);
    const after = textBetween(editor, sel.to, Math.min(size, sel.to + CONTEXT_AFTER * 2)).slice(0, CONTEXT_AFTER);
    const nearby = [before, hasSelection ? '[…selected text…]' : '[cursor]', after].filter(Boolean).join('\n');

    setBusy(label);
    setError('');
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch('/api/ai/write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          prompt: instruction,
          format,
          // Some actions (Full draft) need at least a given length.
          length: minLength && ORDER.indexOf(minLength) > ORDER.indexOf(length) ? minLength : length,
          mode: hasSelection ? mode : 'add',
          selected: sel.text || undefined,
          nearby: nearby.trim() || undefined,
          board: docTitle,
          surface: 'document',
          providers: textProviderChain(ai),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
      const blocks = (data?.blocks ?? []) as PenBlock[];
      const content = blocksToContent(blocks, asTasks);
      if (!content.length) throw new Error('The AI wrote nothing usable. Try rephrasing.');
      if (ctrl.signal.aborted) return;
      insert(content, hasSelection && data?.action === 'replace');
      onClose();
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setBusy(null);
      }
    }
  };

  /** Replace the selection, or add after its block (or at an empty line), then select the new text. */
  const insert = (content: JSONContent[], replace: boolean) => {
    const { doc } = editor.state;
    const clamp = (n: number) => Math.max(0, Math.min(n, doc.content.size));
    let range: { from: number; to: number };
    let nodes: JSONContent | JSONContent[] = content;
    if (replace) {
      range = { from: clamp(sel.from), to: clamp(sel.to) };
      // One paragraph rewritten inside a line stays part of that line.
      if (content.length === 1 && content[0].type === 'paragraph') nodes = content[0].content ?? [];
    } else {
      const $pos = doc.resolve(clamp(hasSelection ? sel.to : sel.from));
      if ($pos.depth === 0) range = { from: $pos.pos, to: $pos.pos };
      else {
        const block = $pos.node(1);
        const start = $pos.before(1);
        const end = $pos.after(1);
        // An empty line is replaced; otherwise the answer goes after the block.
        range = !hasSelection && block.type.name === 'paragraph' && block.content.size === 0 ? { from: start, to: end } : { from: end, to: end };
      }
    }
    const oldSize = doc.content.size;
    editor.chain().focus().insertContentAt(range, nodes).run();
    // Select what was written: from the insert point to its end, snapped to text.
    const next = editor.state.doc;
    const end = Math.min(range.to + (next.content.size - oldSize), next.content.size);
    editor
      .chain()
      .command(({ tr }) => {
        tr.setSelection(TextSelection.between(next.resolve(Math.min(range.from, end)), next.resolve(end)));
        return true;
      })
      .scrollIntoView()
      .run();
  };

  const runPreset = (p: PenPreset & { tasks?: boolean; minLength?: PenLength }) =>
    run(
      presetPrompt(p, hasArabic(sel.text || textBetween(editor, 0, editor.state.doc.content.size).slice(0, 400)), prompt),
      p.mode,
      p.format,
      p.label,
      !!p.tasks,
      p.minLength,
    );

  // The AI Pen's quick actions run at once (after mount, outside the render).
  const autoRan = useRef(false);
  useEffect(() => {
    if (!autoPreset || autoRan.current) return;
    autoRan.current = true;
    const p = presets.find(x => x.id === autoPreset);
    if (!p) return;
    setTimeout(() => void runPreset(p), 0);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once

  const panel = isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line';
  const chip = (on = false) =>
    `h-7 px-2.5 shrink-0 inline-flex items-center gap-1 rounded-full border text-[12px] font-medium transition-colors disabled:opacity-50 ${
      on
        ? 'bg-brand-500 border-brand-500 text-white'
        : isDarkMode
          ? 'border-night-line text-zinc-300 hover:bg-night-3'
          : 'border-sand-line text-ink-soft hover:bg-cream hover:text-ink'
    }`;
  const muted = isDarkMode ? 'text-zinc-500' : 'text-ink-soft';

  return (
    <div
      role="dialog"
      aria-label="Write with AI"
      style={anchorStyle(anchor)}
      className={`${anchor ? 'z-40' : 'absolute z-30 left-1/2 -translate-x-1/2 top-full mt-2'} w-[min(640px,calc(100vw-32px))] rounded-2xl border shadow-2xl p-3 ${panel}`}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
          editor.commands.focus();
        }
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="w-4 h-4 text-brand-500 shrink-0" />
        <p className="text-[13px] font-semibold flex-1 min-w-0 truncate">
          {hasSelection ? 'Rewrite or build on the selected text' : 'Write at the cursor'}
        </p>
        <span className={`text-[11px] font-mono truncate max-w-[140px] ${muted}`} title={`Writes with ${provider}`}>
          {provider}
        </span>
        <button onClick={onClose} className={`p-1 rounded-md ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`} aria-label="Close">
          <X className="w-4 h-4" />
        </button>
      </div>

      {hasSelection && (
        <p dir="auto" className={`mb-2 px-2.5 py-1.5 rounded-lg text-[12px] line-clamp-2 ${isDarkMode ? 'bg-night-3 text-zinc-400' : 'bg-cream text-ink-soft'}`}>
          {sel.text}
        </p>
      )}

      <form
        className="flex items-end gap-2"
        onSubmit={e => {
          e.preventDefault();
          void run(prompt, 'auto', 'auto', 'Writing');
        }}
      >
        <textarea
          ref={inputRef}
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void run(prompt, 'auto', 'auto', 'Writing');
            }
          }}
          rows={2}
          dir="auto"
          disabled={!!busy}
          placeholder={hasSelection ? 'Tell the AI what to do with it… (or pick an action)' : 'What should the AI write? e.g. "A lesson plan about the water cycle"'}
          aria-label="Instruction for the AI"
          className={`flex-1 min-w-0 resize-none px-3 py-2 rounded-xl border text-sm outline-none focus:border-brand-500 ${
            isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-cream/60 border-sand-line text-ink'
          }`}
        />
        <button
          type="submit"
          disabled={!!busy || !prompt.trim()}
          className="h-10 w-10 shrink-0 inline-flex items-center justify-center rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white"
          aria-label="Write"
          title="Write (Enter)"
        >
          {busy === 'Writing' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {presets.map(p => (
          <button key={p.id} type="button" title={p.hint} disabled={!!busy} onClick={() => void runPreset(p)} className={chip()}>
            {busy === p.label && <Loader2 className="w-3 h-3 animate-spin" />}
            {p.label}
          </button>
        ))}
      </div>

      <div className={`mt-2.5 pt-2.5 border-t flex flex-wrap items-center gap-1.5 ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`}>
        <span className={`text-[11.5px] mr-1 ${muted}`}>Length</span>
        {DOC_LENGTHS.map(l => (
          <button key={l.id} type="button" onClick={() => chooseLength(l.id)} className={chip(length === l.id)} title={`About ${l.words.toLocaleString()} words`}>
            {l.name}
            <span className="opacity-60 font-normal">~{l.words.toLocaleString()}</span>
          </button>
        ))}
        {busy && (
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              setBusy(null);
            }}
            className={`ml-auto ${chip()}`}
          >
            Stop
          </button>
        )}
      </div>

      {busy && (
        <p className={`mt-2 text-[12px] flex items-center gap-1.5 ${muted}`} role="status">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          {ORDER.indexOf(length) >= 2 || busy === 'Full draft'
            ? 'Writing long, detailed text: this can take a minute or two.'
            : 'Writing…'}
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[12px] text-red-500 break-words">
          {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------ AI pictures ------------------------------ */

interface PictureProps {
  isDarkMode: boolean;
  /** Starts the description (the selected text). */
  initialPrompt: string;
  onClose: () => void;
  /** Puts the picture (data URL) into the document. */
  onInsert: (dataURL: string, alt: string) => Promise<void>;
}

/** A picture made from a description by the picture service in Settings (auto switch included). */
export function DocumentPicture({ isDarkMode, initialPrompt, onClose, onInsert }: PictureProps) {
  const [prompt, setPrompt] = useState(initialPrompt.slice(0, 400));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    return () => abortRef.current?.abort();
  }, []);

  const generate = async () => {
    const description = prompt.trim();
    if (busy || !description) return;
    const providers = imageProviderChain(loadAiSettings());
    if (!providers?.length) {
      setError('Choose a picture service in Settings → AI integration first.');
      return;
    }
    setBusy(true);
    setError('');
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          providers,
          query: description,
          prompt: `${description}. A clear, well-composed illustration for a document, no text or letters in the image.`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || typeof data?.dataURL !== 'string') throw new Error(data?.error || 'Could not make the picture.');
      if (ctrl.signal.aborted) return;
      await onInsert(data.dataURL, description);
      onClose();
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      if (abortRef.current === ctrl) {
        abortRef.current = null;
        setBusy(false);
      }
    }
  };

  const panel = isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line';
  const muted = isDarkMode ? 'text-zinc-500' : 'text-ink-soft';
  return (
    <div
      role="dialog"
      aria-label="AI picture"
      className={`absolute z-30 left-1/2 -translate-x-1/2 top-full mt-2 w-[min(560px,calc(100vw-32px))] rounded-2xl border shadow-2xl p-3 ${panel}`}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="flex items-center gap-2 mb-2">
        <ImagePlus className="w-4 h-4 text-brand-500 shrink-0" />
        <p className="text-[13px] font-semibold flex-1">Make a picture with AI</p>
        <button onClick={onClose} className={`p-1 rounded-md ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`} aria-label="Close">
          <X className="w-4 h-4" />
        </button>
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={e => {
          e.preventDefault();
          void generate();
        }}
      >
        <textarea
          ref={inputRef}
          value={prompt}
          onChange={e => setPrompt(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void generate();
            }
          }}
          rows={2}
          dir="auto"
          disabled={busy}
          placeholder='Describe the picture, e.g. "A plant cell with its chloroplasts, labelled diagram style"'
          aria-label="Picture description"
          className={`flex-1 min-w-0 resize-none px-3 py-2 rounded-xl border text-sm outline-none focus:border-brand-500 ${
            isDarkMode ? 'bg-night-3 border-night-line text-zinc-100' : 'bg-cream/60 border-sand-line text-ink'
          }`}
        />
        <button
          type="submit"
          disabled={busy || !prompt.trim()}
          className="h-10 px-3 shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white text-sm font-semibold"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          Create
        </button>
      </form>
      <p className={`mt-2 text-[12px] ${muted}`} role="status">
        {busy ? 'Making the picture: this can take up to a minute.' : 'The picture goes in at the cursor. Uses the picture service from Settings → AI integration.'}
      </p>
      {error && (
        <p role="alert" className="mt-1 text-[12px] text-red-500 break-words">
          {error}
        </p>
      )}
    </div>
  );
}
