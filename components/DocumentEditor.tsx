'use client';

/**
 * One document, edited like a page in a word processor: a toolbar at the top,
 * a paper sheet in the middle. Tiptap does the editing; the content is saved
 * (Tiptap JSON) 600 ms after the last change and when the editor closes.
 *
 * Every paragraph takes its direction from its own text (`textDirection:
 * 'auto'`), so Arabic and English lines can share a document.
 *
 * Besides text: pictures (pasted, dropped, picked or made by AI), drawings
 * (shapes, diagrams, templates and AI diagrams, drawn with the board editor:
 * components/DocumentDrawing.tsx) and the AI Pen, a bar of quick actions
 * next to selected text.
 */
import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  ChevronDown,
  FileDown,
  Check,
  Code,
  Download,
  Eraser,
  Heart,
  Highlighter,
  Image as ImageIcon,
  ImagePlus,
  LayoutDashboard,
  Network,
  PenLine,
  Plus,
  Shapes,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Loader2,
  Minus,
  Printer,
  Quote,
  Redo2,
  Sparkles,
  SquareCode,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
  Zap,
} from 'lucide-react';
import { PREVIEW_CHARS, saveDocument, UNTITLED, type DocMeta } from '@/lib/documents';
import { downloadDocument, printDocument } from '@/lib/documentExport';
import DocumentAi, { DocumentPicture, type PanelAnchor } from '@/components/DocumentAi';
import { Drawing, DrawingEditor, renderDrawing, type DrawingAttrs } from '@/components/DocumentDrawing';
import { PEN_PRESETS_TEXT } from '@/lib/aiPen';
import { TextSelection } from '@tiptap/pm/state';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { documentToBoard, type BoardContent } from '@/lib/documentToBoard';
import { DIAGRAM_KINDS, textToDiagram, type DiagramKind } from '@/lib/textDiagram';
import VisualizePanel from '@/components/VisualizePanel';
import type { WhiteboardProject } from '@/types/whiteboard';

const SAVE_DELAY_MS = 600;
/** A4 at 96 dpi (210 × 297 mm), like Word and Google Docs on screen. The margins are 1 inch (Tailwind sm:p-24 = 96 px). */
const A4_W = 794;
const A4_H = 1123;
/** Pasted and inserted pictures are scaled down to this width, so documents stay small. */
const MAX_IMAGE_PX = 1600;

interface Props {
  meta: DocMeta;
  initialContent: JSONContent;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  boards: WhiteboardProject[];
  onSendToBoard: (title: string, content: BoardContent, boardId: string | null) => Promise<void>;
  onBack: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
}

/** A picture file as a JPEG/PNG data URL no wider than MAX_IMAGE_PX. */
async function imageToDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new window.Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_IMAGE_PX / (img.naturalWidth || 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    // PNG keeps transparency and sharp screenshots; photos get JPEG.
    return file.type === 'image/png' || file.type === 'image/gif' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const imageFiles = (list: FileList | null | undefined) => Array.from(list ?? []).filter(f => f.type.startsWith('image/'));

/** A picture from a data URL (AI pictures), scaled like a pasted one. */
async function dataUrlToFile(dataURL: string, name: string): Promise<File> {
  const blob = await (await fetch(dataURL)).blob();
  return new File([blob], name, { type: blob.type || 'image/png' });
}

/** Where new content goes: the empty line the cursor is on, or after the block it is in. */
function insertionRange(editor: Editor): { from: number; to: number } {
  const { $from } = editor.state.selection;
  if ($from.depth === 0) return { from: $from.pos, to: $from.pos };
  const block = $from.node(1);
  const empty = block.type.name === 'paragraph' && block.content.size === 0;
  return empty ? { from: $from.before(1), to: $from.after(1) } : { from: $from.after(1), to: $from.after(1) };
}

type Panel = { kind: 'ai'; anchor?: PanelAnchor; preset?: string } | { kind: 'picture' } | null;

/** A drawing open in the board editor: an existing block (`pos`) or a new one. */
interface Editing {
  pos: number | null;
  insertAt: { from: number; to: number };
  elements: ExcalidrawElement[];
  title: string;
  startWith?: 'ai' | 'templates';
}

async function insertImages(editor: Editor, files: File[], pos?: number) {
  for (const file of files) {
    try {
      const src = await imageToDataUrl(file);
      const chain = editor.chain().focus();
      (pos !== undefined ? chain.insertContentAt(pos, { type: 'image', attrs: { src, alt: file.name } }) : chain.setImage({ src, alt: file.name })).run();
    } catch (e) {
      console.error('Could not insert the picture:', e);
    }
  }
}

export default function DocumentEditor({ meta, initialContent, isDarkMode, onToggleDarkMode, boards, onSendToBoard, onBack, onToggleFavorite, onDelete }: Props) {
  const [title, setTitle] = useState(meta.title === UNTITLED ? '' : meta.title);
  const [status, setStatus] = useState<'saved' | 'saving' | 'failed'>('saved');
  const [words, setWords] = useState(meta.words || 0);
  const [panel, setPanel] = useState<Panel>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  /** "Turn into a diagram" running (label) or failed (error). */
  const [diagramJob, setDiagramJob] = useState<{ label: string; error?: string } | null>(null);
  const diagramAbort = useRef<AbortController | null>(null);
  /** ⚡ Visualize: the text it was opened on (null: closed), and where the visual goes. */
  const [visualizeText, setVisualizeText] = useState<string | null>(null);
  const visualizeAt = useRef<{ at: number; stop: () => void } | null>(null);
  const [pages, setPages] = useState(1);
  const sheetRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Changes waiting to be saved, merged: a new title and/or "the content changed".
  const pending = useRef<{ timer?: ReturnType<typeof setTimeout>; title?: string; content?: boolean }>({});
  const fileInput = useRef<HTMLInputElement>(null);
  // The paste and drop handlers and the save run outside React; they read the editor from here.
  const editorRef = useRef<Editor | null>(null);

  /** Save what is waiting now (after the delay, and when the document closes). */
  const flush = async () => {
    const p = pending.current;
    clearTimeout(p.timer);
    const { title: newTitle, content } = p;
    pending.current = {};
    const ed = editorRef.current;
    if (newTitle === undefined && !(content && ed)) return;
    try {
      await saveDocument(meta.id, {
        ...(newTitle !== undefined ? { title: newTitle } : {}),
        ...(content && ed
          ? {
              content: ed.getJSON(),
              preview: ed.getText({ blockSeparator: ' ' }).replace(/\s+/g, ' ').trim().slice(0, PREVIEW_CHARS),
              words: ed.storage.characterCount.words(),
            }
          : {}),
      });
      setStatus('saved');
    } catch (e) {
      console.error('Could not save the document:', e);
      setStatus('failed');
    }
  };

  const queue = (change: { title?: string; content?: boolean }) => {
    const p = pending.current;
    clearTimeout(p.timer);
    pending.current = { ...p, ...change };
    setStatus('saving');
    pending.current.timer = setTimeout(flush, SAVE_DELAY_MS);
  };

  const editor = useEditor({
    immediatelyRender: false,
    textDirection: 'auto',
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      Placeholder.configure({ placeholder: 'Start writing, paste notes, or drop a picture…' }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Highlight,
      Image.configure({ allowBase64: true }),
      TableKit.configure({ table: { resizable: false } }),
      CharacterCount,
      Drawing.configure({
        onEdit: (pos: number, attrs: DrawingAttrs) =>
          setEditing({ pos, insertAt: { from: pos, to: pos }, elements: attrs.elements ?? [], title: attrs.title || 'Drawing' }),
      }),
    ],
    content: initialContent,
    editorProps: {
      attributes: { class: 'digidraw-doc-content', spellcheck: 'true' },
      // ⌘J / Ctrl+J opens the AI panel.
      handleKeyDown: (view, event) => {
        if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'j') {
          event.preventDefault();
          setPanel({ kind: 'ai' });
          return true;
        }
        return false;
      },
      handlePaste: (view, event) => {
        const files = imageFiles(event.clipboardData?.files);
        if (!files.length || !editorRef.current) return false;
        void insertImages(editorRef.current, files);
        return true;
      },
      handleDrop: (view, event) => {
        const files = imageFiles(event.dataTransfer?.files);
        if (!files.length || !editorRef.current) return false;
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void insertImages(editorRef.current, files, pos);
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      setWords(ed.storage.characterCount.words());
      queue({ content: true });
    },
  });
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // While a drawing is open the page must not keep the keyboard: Excalidraw's
  // shortcuts (R for rectangle…) would be typed into the document instead.
  useEffect(() => {
    if (!editing || !editor) return;
    editor.commands.blur();
    (document.activeElement as HTMLElement | null)?.blur?.();
  }, [editing, editor]);

  // Save what is pending when the document closes.
  useEffect(() => () => void flush(), []); // eslint-disable-line react-hooks/exhaustive-deps -- on close only

  /** Open the board editor for a new drawing at the cursor. */
  const newDrawing = (startWith?: Editing['startWith']) => {
    if (!editor) return;
    setPanel(null);
    setEditing({ pos: null, insertAt: insertionRange(editor), elements: [], title: 'Drawing', startWith });
  };

  /** Back from the board editor: put the drawing (as a picture) into the page, update it, or remove it. */
  const finishDrawing = async (elements: ExcalidrawElement[], drawingTitle: string) => {
    const job = editing;
    setEditing(null);
    if (!editor || !job) return;
    const live = elements.filter(el => !el.isDeleted);
    const existing = job.pos !== null ? editor.state.doc.nodeAt(job.pos) : null;
    const isOurs = existing?.type.name === 'drawing';
    try {
      if (!live.length) {
        // Everything was erased: the block goes too.
        if (isOurs) editor.chain().focus().deleteRange({ from: job.pos!, to: job.pos! + existing!.nodeSize }).run();
        return;
      }
      const picture = await renderDrawing(live);
      const attrs = { elements: live, title: drawingTitle, src: picture?.src ?? null, width: picture?.width ?? null };
      if (isOurs) {
        editor
          .chain()
          .focus()
          .command(({ tr }) => {
            tr.setNodeMarkup(job.pos!, undefined, { ...existing!.attrs, ...attrs });
            return true;
          })
          .run();
      } else {
        editor.chain().focus().insertContentAt(job.insertAt, { type: 'drawing', attrs }).run();
      }
    } catch (e) {
      console.error('Could not put the drawing into the document:', e);
    }
  };

  /** Selected text → an AI diagram, inserted as a drawing under the selection's block. */
  const turnIntoDiagram = async (kind: DiagramKind) => {
    if (!editor || (diagramJob && !diagramJob.error)) return; // one at a time
    const { from, to } = editor.state.selection;
    const text = editor.state.doc.textBetween(from, to, '\n', ' ').trim();
    if (!text) return;
    // Where it goes: after the block the selection ends in, kept in place while the user keeps typing.
    const $to = editor.state.doc.resolve(to);
    let at = $to.depth ? $to.after(1) : to;
    const follow = ({ transaction }: { transaction: { mapping: { map: (p: number) => number } } }) => {
      at = transaction.mapping.map(at);
    };
    editor.on('transaction', follow);
    const ctrl = new AbortController();
    diagramAbort.current = ctrl;
    setDiagramJob({ label: kind.id === 'auto' ? 'Drawing a diagram' : `Drawing a ${kind.label.toLowerCase()}` });
    try {
      const elements = await textToDiagram(text, kind.id, ctrl.signal);
      const picture = await renderDrawing(elements);
      if (ctrl.signal.aborted) return;
      const title = kind.id === 'auto' ? 'Diagram' : kind.label;
      editor
        .chain()
        .insertContentAt(Math.min(at, editor.state.doc.content.size), {
          type: 'drawing',
          attrs: { elements, title, src: picture?.src ?? null, width: picture?.width ?? null },
        })
        .run();
      setDiagramJob(null);
    } catch (e) {
      if ((e as { name?: string })?.name === 'AbortError') return;
      setDiagramJob({ label: '', error: e instanceof Error ? e.message : 'Could not draw the diagram.' });
    } finally {
      editor.off('transaction', follow);
      if (diagramAbort.current === ctrl) diagramAbort.current = null;
    }
  };

  /**
   * ⚡ Visualize on the selected text (or an empty panel to paste text into).
   * The visual goes after the block the selection ends in (or at the cursor),
   * a place kept up to date while the panel is open.
   */
  const openVisualize = () => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    const text = empty ? '' : editor.state.doc.textBetween(from, to, '\n', ' ').trim();
    const $to = editor.state.doc.resolve(to);
    const place = { at: $to.depth ? $to.after(1) : to, stop: () => {} };
    const follow = ({ transaction }: { transaction: { mapping: { map: (p: number) => number } } }) => {
      place.at = transaction.mapping.map(place.at);
    };
    editor.on('transaction', follow);
    place.stop = () => editor.off('transaction', follow);
    visualizeAt.current?.stop();
    visualizeAt.current = place;
    // The page stays still behind the panel; keys go to the panel.
    editor.commands.blur();
    setVisualizeText(text);
  };
  const closeVisualize = () => {
    visualizeAt.current?.stop();
    visualizeAt.current = null;
    setVisualizeText(null);
  };
  const insertVisual = async (elements: ExcalidrawElement[], title = 'Visual') => {
    const place = visualizeAt.current;
    if (!editor || !place) return;
    const picture = await renderDrawing(elements);
    editor
      .chain()
      .insertContentAt(Math.min(place.at, editor.state.doc.content.size), {
        type: 'drawing',
        attrs: { elements, title, src: picture?.src ?? null, width: picture?.width ?? null },
      })
      .run();
  };

  const insertPicture = async (dataURL: string, alt: string) => {
    if (!editor) return;
    const file = await dataUrlToFile(dataURL, alt.slice(0, 60) || 'picture');
    await insertImages(editor, [file], insertionRange(editor).from);
  };

  const changeTitle = (value: string) => {
    setTitle(value);
    queue({ title: value.trim() || UNTITLED });
  };

  // The sheet grows a whole A4 page at a time as the text grows.
  useEffect(() => {
    const sheet = sheetRef.current;
    const content = contentRef.current;
    if (!sheet || !content) return;
    const measure = () => {
      const cs = getComputedStyle(sheet);
      const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      setPages(Math.max(1, Math.ceil((content.offsetHeight + padY) / A4_H)));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(content);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, [editor]);

  const shell = isDarkMode ? 'bg-night text-zinc-100' : 'bg-cream text-ink';
  const bar = isDarkMode ? 'bg-night-2 border-night-line' : 'bg-paper border-sand-line';
  const ghost = isDarkMode ? 'text-zinc-400 hover:text-white hover:bg-night-3' : 'text-ink-soft hover:text-ink hover:bg-cream';
  const docTitle = title.trim() || UNTITLED;

  return (
    <div className={`flex-1 h-full min-h-0 flex flex-col ${shell}`}>
      {/* Header: back, title, save state, actions */}
      <header className={`shrink-0 flex items-center gap-2 px-3 sm:px-4 h-14 border-b ${bar}`}>
        <button onClick={onBack} className={`p-2 rounded-lg ${ghost}`} title="All documents" aria-label="Back to all documents">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <input
          value={title}
          onChange={e => changeTitle(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (!editor) return;
              // Focus now (commands.focus waits a frame, so fast typing would still land in the title).
              editor.view.dom.focus();
              editor.commands.setTextSelection(1);
            }
          }}
          placeholder={UNTITLED}
          aria-label="Document title"
          dir="auto"
          className="flex-1 min-w-0 bg-transparent outline-none text-[15px] font-semibold placeholder:text-ink-soft/60 truncate"
        />
        <span className={`hidden sm:flex items-center gap-1.5 text-xs shrink-0 ${status === 'failed' ? 'text-red-500' : isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`} role="status">
          {status === 'saving' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : status === 'saved' ? <Check className="w-3.5 h-3.5" /> : null}
          {status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : 'Not saved'}
          <span aria-hidden>·</span>
          {words} {words === 1 ? 'word' : 'words'}
          <span aria-hidden>·</span>
          {pages} {pages === 1 ? 'page' : 'pages'} A4
        </span>
        {editor && (
          <SendToBoard
            isDarkMode={isDarkMode}
            boards={boards}
            onSend={async boardId => {
              await flush();
              await onSendToBoard(docTitle, await documentToBoard(docTitle, editor.getJSON()), boardId);
            }}
          />
        )}
        <button onClick={onToggleFavorite} className={`p-2 rounded-lg ${ghost}`} title={meta.isFavorite ? 'Remove from favorites' : 'Add to favorites'}>
          <Heart className={`w-4 h-4 ${meta.isFavorite ? 'fill-brand-500 text-brand-500' : ''}`} />
        </button>
        {editor && <ExportMenu editor={editor} title={docTitle} isDarkMode={isDarkMode} ghost={ghost} />}
        <button onClick={() => editor && printDocument(docTitle, editor.getHTML())} className={`p-2 rounded-lg ${ghost}`} title="Print or save as PDF" aria-label="Print">
          <Printer className="w-4 h-4" />
        </button>
        <button onClick={onDelete} className={`p-2 rounded-lg ${ghost} hover:!text-red-500`} title="Delete document" aria-label="Delete document">
          <Trash2 className="w-4 h-4" />
        </button>
      </header>

      {editor && (
        <Toolbar
          editor={editor}
          isDarkMode={isDarkMode}
          onPickImage={() => fileInput.current?.click()}
          aiOpen={panel?.kind === 'ai' && !panel.anchor}
          onToggleAi={() => setPanel(p => (p?.kind === 'ai' && !p.anchor ? null : { kind: 'ai' }))}
          pictureOpen={panel?.kind === 'picture'}
          onTogglePicture={() => setPanel(p => (p?.kind === 'picture' ? null : { kind: 'picture' }))}
          onDrawing={newDrawing}
          onVisualize={openVisualize}
          ai={
            panel?.kind === 'ai' ? (
              <DocumentAi
                editor={editor}
                isDarkMode={isDarkMode}
                docTitle={docTitle}
                anchor={panel.anchor}
                autoPreset={panel.preset}
                onClose={() => setPanel(null)}
              />
            ) : panel?.kind === 'picture' ? (
              <DocumentPicture
                isDarkMode={isDarkMode}
                initialPrompt={editor.state.selection.empty ? '' : editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, ' ')}
                onInsert={insertPicture}
                onClose={() => setPanel(null)}
              />
            ) : null
          }
        />
      )}
      {editor && !panel && !editing && (
        <PenBar
          editor={editor}
          isDarkMode={isDarkMode}
          diagramBusy={!!diagramJob && !diagramJob.error}
          onOpen={(anchor, preset) => setPanel({ kind: 'ai', anchor, preset })}
          onDiagram={kind => void turnIntoDiagram(kind)}
          onVisualize={openVisualize}
        />
      )}
      <VisualizePanel
        isOpen={visualizeText !== null}
        text={visualizeText ?? ''}
        onClose={closeVisualize}
        onInsert={(elements, title) => void insertVisual(elements, title)}
        isDarkMode={isDarkMode}
        target="page"
      />
      {diagramJob && (
        <div
          role={diagramJob.error ? 'alert' : 'status'}
          className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-40 max-w-[min(560px,calc(100vw-32px))] flex items-center gap-3 pl-4 pr-2 py-2 rounded-full border shadow-xl text-[13px] ${
            isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-white border-sand-line text-ink'
          }`}
        >
          {diagramJob.error ? (
            <span className="text-red-500 break-words">{diagramJob.error}</span>
          ) : (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-brand-500 shrink-0" />
              <span>{diagramJob.label} from your text…</span>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              diagramAbort.current?.abort();
              setDiagramJob(null);
            }}
            className={`h-7 px-3 rounded-full text-[12px] font-semibold ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`}
          >
            {diagramJob.error ? 'Close' : 'Stop'}
          </button>
        </div>
      )}
      {editing && (
        <DrawingEditor
          initial={{ elements: editing.elements, title: editing.title }}
          startWith={editing.startWith}
          isDarkMode={isDarkMode}
          onToggleDarkMode={onToggleDarkMode}
          onDone={(els, t) => void finishDrawing(els, t)}
        />
      )}
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={e => {
          if (editor) void insertImages(editor, imageFiles(e.target.files));
          e.target.value = '';
        }}
      />

      {/* The page */}
      <div className="flex-1 min-h-0 overflow-y-auto" onMouseDown={e => {
        // A click in the grey margin puts the cursor at the end, like a word processor.
        if (e.target === e.currentTarget && editor) {
          e.preventDefault();
          editor.commands.focus('end');
        }
      }}>
        {/* An A4 sheet: 794 px wide, as tall as its pages, page ends marked */}
        <div
          ref={sheetRef}
          style={{ width: `min(${A4_W}px, calc(100% - 32px))`, height: pages * A4_H }}
          className={`digidraw-doc relative mx-auto my-6 sm:my-10 border px-6 py-10 sm:p-24 shadow-[0_1px_3px_rgba(0,0,0,0.08),0_8px_24px_-12px_rgba(0,0,0,0.18)] ${
            isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'
          }`}
          onMouseDown={e => {
            if (e.target === e.currentTarget && editor) {
              e.preventDefault();
              editor.commands.focus('end');
            }
          }}
        >
          {Array.from({ length: pages - 1 }, (_, i) => (
            <div key={i} aria-hidden className="digidraw-doc-break pointer-events-none absolute inset-x-0" style={{ top: (i + 1) * A4_H }}>
              <span>{i + 2}</span>
            </div>
          ))}
          <div ref={contentRef}>
            <EditorContent editor={editor} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- toolbar -------------------------------- */

const toolBtnClass = (active: boolean, dark: boolean) =>
  `h-8 min-w-8 px-1.5 shrink-0 inline-flex items-center justify-center rounded-md text-sm transition-colors disabled:opacity-35 ${
    active ? 'bg-brand-500/15 text-brand-500' : dark ? 'text-zinc-300 hover:bg-night-3' : 'text-ink-soft hover:bg-cream hover:text-ink'
  }`;

interface ToolBtnProps {
  on?: boolean;
  title: string;
  onClick: () => void;
  disabled?: boolean;
  dark: boolean;
  children: React.ReactNode;
}

function ToolBtn({ on = false, title, onClick, disabled, dark, children }: ToolBtnProps) {
  return (
    <button
      type="button"
      // Keep the selection in the page while clicking the toolbar.
      onMouseDown={e => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={on}
      className={toolBtnClass(on, dark)}
    >
      {children}
    </button>
  );
}

interface ToolbarProps {
  editor: Editor;
  isDarkMode: boolean;
  onPickImage: () => void;
  aiOpen: boolean;
  onToggleAi: () => void;
  pictureOpen: boolean;
  onTogglePicture: () => void;
  onDrawing: (startWith?: 'ai' | 'templates') => void;
  onVisualize: () => void;
  /** The open panel (AI, AI picture), shown under the toolbar. */
  ai: React.ReactNode;
}

function Toolbar({ editor, isDarkMode, onPickImage, aiOpen, onToggleAi, pictureOpen, onTogglePicture, onDrawing, onVisualize, ai }: ToolbarProps) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive('heading', { level: 1 })
        ? 'h1'
        : e.isActive('heading', { level: 2 })
          ? 'h2'
          : e.isActive('heading', { level: 3 })
            ? 'h3'
            : 'p',
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      highlight: e.isActive('highlight'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      left: e.isActive({ textAlign: 'left' }),
      center: e.isActive({ textAlign: 'center' }),
      right: e.isActive({ textAlign: 'right' }),
      justify: e.isActive({ textAlign: 'justify' }),
      bullet: e.isActive('bulletList'),
      ordered: e.isActive('orderedList'),
      task: e.isActive('taskList'),
      quote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      table: e.isActive('table'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');

  const bar = isDarkMode ? 'bg-night-2/95 border-night-line' : 'bg-paper/95 border-sand-line';
  const sep = <span className={`w-px h-5 mx-1 shrink-0 ${isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`} aria-hidden />;
  const c = () => editor.chain().focus();
  const i = 'w-4 h-4';

  const openLink = () => {
    setHref((editor.getAttributes('link').href as string) || '');
    setLinkOpen(true);
  };
  const applyLink = () => {
    const url = href.trim();
    if (!url) c().extendMarkRange('link').unsetLink().run();
    else c().extendMarkRange('link').setLink({ href: /^[a-z]+:/i.test(url) ? url : `https://${url}` }).run();
    setLinkOpen(false);
  };

  return (
    <div className={`relative shrink-0 border-b ${bar}`}>
      <div className="flex items-center gap-0.5 px-2 sm:px-4 h-11 overflow-x-auto" role="toolbar" aria-label="Formatting">
        <button
          type="button"
          onMouseDown={e => e.preventDefault()}
          onClick={onToggleAi}
          aria-pressed={aiOpen}
          title="Write with AI (⌘J)"
          className={`h-8 px-2.5 mr-1 shrink-0 inline-flex items-center gap-1.5 rounded-lg text-[13px] font-semibold transition-colors ${
            aiOpen ? 'bg-brand-600 text-white' : 'bg-brand-500/12 text-brand-500 hover:bg-brand-500/20'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          AI
        </button>
        {sep}
        <ToolBtn dark={isDarkMode} title="Undo (⌘Z)" onClick={() => c().undo().run()} disabled={!s.canUndo}>
          <Undo2 className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} title="Redo (⇧⌘Z)" onClick={() => c().redo().run()} disabled={!s.canRedo}>
          <Redo2 className={i} />
        </ToolBtn>
        {sep}
        <select
          value={s.block}
          aria-label="Text style"
          onChange={e => {
            const v = e.target.value;
            if (v === 'p') c().setParagraph().run();
            else c().setHeading({ level: Number(v[1]) as 1 | 2 | 3 }).run();
          }}
          className={`h-8 shrink-0 px-2 rounded-md border text-[13px] outline-none ${
            isDarkMode ? 'bg-night-3 border-night-line text-zinc-200' : 'bg-white border-sand-line text-ink'
          }`}
        >
          <option value="p">Normal text</option>
          <option value="h1">Title</option>
          <option value="h2">Heading</option>
          <option value="h3">Subheading</option>
        </select>
        {sep}
        <ToolBtn dark={isDarkMode} on={s.bold} title="Bold (⌘B)" onClick={() => c().toggleBold().run()}>
          <Bold className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.italic} title="Italic (⌘I)" onClick={() => c().toggleItalic().run()}>
          <Italic className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.underline} title="Underline (⌘U)" onClick={() => c().toggleUnderline().run()}>
          <UnderlineIcon className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.strike} title="Strikethrough" onClick={() => c().toggleStrike().run()}>
          <Strikethrough className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.highlight} title="Highlight" onClick={() => c().toggleHighlight().run()}>
          <Highlighter className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.code} title="Inline code" onClick={() => c().toggleCode().run()}>
          <Code className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.link} title="Link" onClick={openLink}>
          <LinkIcon className={i} />
        </ToolBtn>
        {sep}
        <ToolBtn dark={isDarkMode} on={s.left} title="Align left" onClick={() => c().setTextAlign('left').run()}>
          <AlignLeft className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.center} title="Align centre" onClick={() => c().setTextAlign('center').run()}>
          <AlignCenter className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.right} title="Align right" onClick={() => c().setTextAlign('right').run()}>
          <AlignRight className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.justify} title="Justify" onClick={() => c().setTextAlign('justify').run()}>
          <AlignJustify className={i} />
        </ToolBtn>
        {sep}
        <ToolBtn dark={isDarkMode} on={s.bullet} title="Bulleted list" onClick={() => c().toggleBulletList().run()}>
          <List className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.ordered} title="Numbered list" onClick={() => c().toggleOrderedList().run()}>
          <ListOrdered className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.task} title="Checklist" onClick={() => c().toggleTaskList().run()}>
          <ListChecks className={i} />
        </ToolBtn>
        {sep}
        <ToolBtn dark={isDarkMode} on={s.quote} title="Quote" onClick={() => c().toggleBlockquote().run()}>
          <Quote className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.codeBlock} title="Code block" onClick={() => c().toggleCodeBlock().run()}>
          <SquareCode className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} title="Divider" onClick={() => c().setHorizontalRule().run()}>
          <Minus className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={s.table} title="Table" onClick={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} disabled={s.table}>
          <TableIcon className={i} />
        </ToolBtn>
        {sep}
        <ToolBtn dark={isDarkMode} title="Drawing: shapes, arrows, diagrams and your shape library" onClick={() => onDrawing()}>
          <Shapes className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} title="AI diagram: describe it, AI draws it" onClick={() => onDrawing('ai')}>
          <Network className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} title="Visualize: the selected (or pasted) text as ready-made visuals" onClick={onVisualize}>
          <Zap className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} on={pictureOpen} title="AI picture: describe it, AI makes it" onClick={onTogglePicture}>
          <ImagePlus className={i} />
        </ToolBtn>
        <ToolBtn dark={isDarkMode} title="Picture (or paste / drop one)" onClick={onPickImage}>
          <ImageIcon className={i} />
        </ToolBtn>
        {sep}
        <ToolBtn dark={isDarkMode} title="Clear formatting" onClick={() => c().unsetAllMarks().clearNodes().run()}>
          <Eraser className={i} />
        </ToolBtn>
      </div>

      {/* Table tools, while the cursor is in a table */}
      {s.table && (
        <div className={`flex items-center gap-1 px-2 sm:px-4 h-9 border-t overflow-x-auto text-[12px] ${isDarkMode ? 'border-night-line' : 'border-sand-line'}`}>
          <span className={`shrink-0 mr-1 font-semibold ${isDarkMode ? 'text-zinc-400' : 'text-ink-soft'}`}>Table</span>
          {(
            [
              ['Row above', () => c().addRowBefore().run()],
              ['Row below', () => c().addRowAfter().run()],
              ['Column before', () => c().addColumnBefore().run()],
              ['Column after', () => c().addColumnAfter().run()],
              ['Delete row', () => c().deleteRow().run()],
              ['Delete column', () => c().deleteColumn().run()],
              ['Header row', () => c().toggleHeaderRow().run()],
              ['Delete table', () => c().deleteTable().run()],
            ] as const
          ).map(([label, run]) => (
            <button key={label} type="button" onMouseDown={e => e.preventDefault()} onClick={run} className={`${toolBtnClass(false, isDarkMode)} !h-7 px-2 text-[12px]`}>
              {label}
            </button>
          ))}
        </div>
      )}

      {ai}

      {/* Link editor */}
      {linkOpen && (
        <form
          onSubmit={e => {
            e.preventDefault();
            applyLink();
          }}
          className={`absolute z-20 left-1/2 -translate-x-1/2 top-12 flex items-center gap-2 p-2 rounded-xl border shadow-xl w-[min(420px,calc(100vw-32px))] ${
            isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'
          }`}
        >
          <input
            autoFocus
            value={href}
            onChange={e => setHref(e.target.value)}
            onKeyDown={e => e.key === 'Escape' && (setLinkOpen(false), editor.commands.focus())}
            placeholder="Paste a link (empty removes it)"
            aria-label="Link address"
            className={`flex-1 min-w-0 h-9 px-3 rounded-lg border text-sm outline-none focus:border-brand-500 ${
              isDarkMode ? 'bg-night-3 border-night-line' : 'bg-cream border-sand-line'
            }`}
          />
          <button type="submit" className="h-9 px-3 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold">
            Apply
          </button>
        </form>
      )}
    </div>
  );
}

/* -------------------------------- AI Pen --------------------------------- */

/** The AI Pen's quick actions on the bar (the rest are in the panel). */
const PEN_BAR = ['expand', 'shorten', 'simplify', 'fix', 'translate'];
const PEN_PANEL_W = 640;
const PEN_PANEL_H = 280;

/** Bumps on every selection change and scroll, so the bar follows the selected text. */
function useSelectionTick(editor: Editor) {
  return useSyncExternalStore(
    notify => {
      let tick = 0;
      const bump = () => {
        tick++;
        notify();
      };
      editor.on('selectionUpdate', bump);
      editor.on('focus', bump);
      editor.on('blur', bump);
      window.addEventListener('scroll', bump, true);
      window.addEventListener('resize', bump);
      return () => {
        void tick;
        editor.off('selectionUpdate', bump);
        editor.off('focus', bump);
        editor.off('blur', bump);
        window.removeEventListener('scroll', bump, true);
        window.removeEventListener('resize', bump);
      };
    },
    () => `${editor.state.selection.from}:${editor.state.selection.to}:${editor.isFocused}:${editor.view.dom.getBoundingClientRect().top}`,
    () => '',
  );
}

/** ✨ AI Pen bar above selected text: quick actions, or open the full panel next to the selection. */
interface PenBarProps {
  editor: Editor;
  isDarkMode: boolean;
  diagramBusy: boolean;
  onOpen: (anchor: PanelAnchor, preset?: string) => void;
  onDiagram: (kind: DiagramKind) => void;
  onVisualize: () => void;
}

function PenBar({ editor, isDarkMode, diagramBusy, onOpen, onDiagram, onVisualize }: PenBarProps) {
  useSelectionTick(editor);
  const [menu, setMenu] = useState(false);
  const { selection } = editor.state;
  const text = selection.empty ? '' : editor.state.doc.textBetween(selection.from, selection.to, ' ').trim();
  if (!text || !editor.isFocused || !(selection instanceof TextSelection)) return null; // (the menu closes with it)

  const start = editor.view.coordsAtPos(selection.from);
  const end = editor.view.coordsAtPos(selection.to);
  const page = editor.view.dom.getBoundingClientRect();
  const top = Math.min(start.top, end.top) - 46;
  if (top < 96 || Math.min(start.top, end.top) > window.innerHeight) return null; // scrolled out of view
  const left = Math.max(8, Math.min(page.left, window.innerWidth - 680));

  const open = (preset?: string) => {
    const vw = window.innerWidth;
    const below = Math.max(start.bottom, end.bottom) + 10;
    const panelTop = below + PEN_PANEL_H < window.innerHeight ? below : Math.max(8, Math.min(start.top, end.top) - PEN_PANEL_H - 10);
    const panelLeft = Math.max(16, Math.min(page.left + page.width / 2 - PEN_PANEL_W / 2, vw - PEN_PANEL_W - 16));
    onOpen({ top: panelTop, left: panelLeft }, preset);
  };

  const presets = PEN_PRESETS_TEXT.filter(p => PEN_BAR.includes(p.id));
  const btn = `h-7 px-2 shrink-0 rounded-md text-[12px] font-medium transition-colors ${
    isDarkMode ? 'text-zinc-300 hover:bg-night-3 hover:text-white' : 'text-ink-soft hover:bg-cream hover:text-ink'
  }`;
  return (
    <div
      role="toolbar"
      aria-label="AI Pen"
      style={{ position: 'fixed', top, left }}
      className={`z-40 flex items-center gap-0.5 p-1 rounded-xl border shadow-lg ${isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'}`}
      // Keep the text selected while clicking the bar.
      onMouseDown={e => e.preventDefault()}
    >
      <button
        type="button"
        onClick={() => open()}
        title="AI Pen: rewrite, expand or build on the selected text"
        className="h-7 px-2 shrink-0 inline-flex items-center gap-1 rounded-md text-[12px] font-semibold text-white bg-brand-500 hover:bg-brand-600"
      >
        <PenLine className="w-3.5 h-3.5" />
        AI Pen
      </button>
      <span className={`w-px h-5 mx-0.5 ${isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`} aria-hidden />
      <div className="relative">
        <button
          type="button"
          disabled={diagramBusy}
          aria-expanded={menu}
          onClick={() => setMenu(v => !v)}
          title="Turn the selected text into a diagram"
          className="h-7 px-2 shrink-0 inline-flex items-center gap-1 rounded-md text-[12px] font-semibold text-brand-500 bg-brand-500/10 hover:bg-brand-500/20 disabled:opacity-50"
        >
          <Network className="w-3.5 h-3.5" />
          Diagram
          <ChevronDown className="w-3 h-3" />
        </button>
        {menu && (
          <div
            role="menu"
            aria-label="Turn into a diagram"
            className={`absolute left-0 top-full mt-1.5 w-60 p-1 rounded-xl border shadow-xl ${isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'}`}
          >
            {DIAGRAM_KINDS.map(k => (
              <button
                key={k.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenu(false);
                  onDiagram(k);
                }}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`}
              >
                <span className="block text-[12.5px] font-semibold">{k.label}</span>
                <span className={`block text-[11px] ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>{k.hint}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onVisualize}
        title="Visualize: see the selected text as ready-made visuals and pick one"
        className="h-7 px-2 shrink-0 inline-flex items-center gap-1 rounded-md text-[12px] font-semibold text-brand-500 bg-brand-500/10 hover:bg-brand-500/20"
      >
        <Zap className="w-3.5 h-3.5" />
        Visualize
      </button>
      <span className={`w-px h-5 mx-0.5 ${isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`} aria-hidden />
      {presets.map(p => (
        <button key={p.id} type="button" title={p.hint} onClick={() => open(p.id)} className={btn}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Download -------------------------------- */

type ExportFormat = 'pdf' | 'docx' | 'html';
const EXPORTS: { id: ExportFormat; label: string; hint: string }[] = [
  { id: 'pdf', label: 'PDF document', hint: '.pdf · A4, ready to share or print' },
  { id: 'docx', label: 'Word document', hint: '.docx · edit in Word, Google Docs or Pages' },
  { id: 'html', label: 'Web page', hint: '.html · opens in any browser' },
];

/** Download menu in the document header: PDF, Word or HTML. */
function ExportMenu({ editor, title, isDarkMode, ghost }: { editor: Editor; title: string; isDarkMode: boolean; ghost: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const run = async (format: ExportFormat) => {
    if (busy) return;
    setError(null);
    setBusy(format);
    try {
      if (format === 'html') downloadDocument(title, editor.getHTML());
      else if (format === 'pdf') {
        const { saveDocumentPdf } = await import('@/lib/documentPdf');
        await saveDocumentPdf(title, editor.getHTML());
      } else {
        const [{ documentToDocx }, { saveBlob, fileName }] = await Promise.all([import('@/lib/documentDocx'), import('@/lib/documentExport')]);
        saveBlob(await documentToDocx(title, editor.getJSON()), `${fileName(title)}.docx`);
      }
      setOpen(false);
    } catch (e) {
      console.error('Export failed:', e);
      setError(e instanceof Error && e.message ? e.message : 'The file could not be made.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className={`p-2 rounded-lg ${ghost}`}
        title="Download as PDF, Word or HTML"
        aria-label="Download document"
        aria-expanded={open}
      >
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Download as"
          className={`absolute right-0 top-full mt-1.5 z-50 w-72 p-1 rounded-xl border shadow-xl ${isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-white border-sand-line text-ink'}`}
        >
          {EXPORTS.map(x => (
            <button
              key={x.id}
              type="button"
              role="menuitem"
              disabled={!!busy}
              onClick={() => void run(x.id)}
              className={`w-full flex items-center gap-2.5 text-left px-2.5 py-2 rounded-lg disabled:opacity-60 ${isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'}`}
            >
              {busy === x.id ? <Loader2 className="w-4 h-4 shrink-0 animate-spin text-brand-500" /> : <FileDown className="w-4 h-4 shrink-0 text-brand-500" />}
              <span className="min-w-0">
                <span className="block text-[13px] font-semibold">{x.label}</span>
                <span className={`block text-[11px] ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>{busy === x.id ? 'Making the file…' : x.hint}</span>
              </span>
            </button>
          ))}
          {error && <div className="m-1 p-2 rounded-lg bg-red-500/10 text-red-500 text-[11px]">{error}</div>}
        </div>
      )}
    </div>
  );
}

/* --------------------------- Send to whiteboard --------------------------- */

const RECENT_BOARDS = 8;

/**
 * "Import to whiteboard": put a document on a new whiteboard or beside the
 * content of an existing one, as board elements you can edit. In the document
 * header (`header`) and on each card of the Documents list (`card`).
 */
export function SendToBoard({
  isDarkMode,
  boards,
  onSend,
  variant = 'header',
}: {
  isDarkMode: boolean;
  boards: WhiteboardProject[];
  onSend: (boardId: string | null) => Promise<void>;
  variant?: 'header' | 'card';
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const recent = [...boards].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, RECENT_BOARDS);

  const send = async (boardId: string | null) => {
    setBusy(true);
    setError('');
    try {
      await onSend(boardId);
    } catch (e) {
      console.error('Could not import the document to the whiteboard:', e);
      setError('Could not import the document to the board.');
      setBusy(false);
    }
  };

  const item = `w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[13px] disabled:opacity-50 ${
    isDarkMode ? 'hover:bg-night-3 text-zinc-200' : 'hover:bg-cream text-ink'
  }`;
  return (
    <div className={variant === 'card' ? 'relative w-full' : 'relative'}>
      <button
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        title="Import to whiteboard: put this document on a board to edit it there"
        className={`h-8 px-2.5 rounded-lg border text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
          variant === 'card' ? 'w-full' : ''
        } ${isDarkMode ? 'border-night-line text-zinc-200 hover:bg-night-3' : 'border-sand-line text-ink hover:bg-cream'}`}
      >
        <LayoutDashboard className="w-4 h-4" />
        <span className={variant === 'card' ? '' : 'hidden md:inline'}>Import to whiteboard</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => !busy && setOpen(false)} aria-hidden />
          <div
            role="menu"
            aria-label="Import to whiteboard"
            onKeyDown={e => e.key === 'Escape' && !busy && setOpen(false)}
            className={`absolute right-0 ${variant === 'card' ? 'left-0 w-auto min-w-64' : 'w-72'} top-full mt-2 z-50 rounded-xl border shadow-2xl p-1.5 ${isDarkMode ? 'bg-night-2 border-night-line' : 'bg-white border-sand-line'}`}
          >
            <p className={`px-3 pt-1.5 pb-2 text-[11.5px] ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
              The text, pictures and drawings become board elements in one frame, ready to edit.

            </p>
            <button role="menuitem" disabled={busy} onClick={() => void send(null)} className={`${item} font-semibold`}>
              {busy ? <Loader2 className="w-4 h-4 animate-spin text-brand-500" /> : <Plus className="w-4 h-4 text-brand-500" />}
              New whiteboard
            </button>
            {recent.length > 0 && (
              <>
                <p className={`px-3 pt-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
                  Add to a board
                </p>
                <div className="max-h-64 overflow-y-auto">
                  {recent.map(b => (
                    <button key={b.id} role="menuitem" disabled={busy} onClick={() => void send(b.id)} className={item}>
                      <LayoutDashboard className={`w-4 h-4 shrink-0 ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`} />
                      <span className="truncate" dir="auto">{b.title}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {error && (
              <p role="alert" className="px-3 py-1.5 text-[12px] text-red-500">
                {error}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
