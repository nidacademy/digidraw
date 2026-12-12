/**
 * Claude's tools (MCP), run in the page: the boards, documents and the drawing
 * engine live here. The desktop app forwards each call (electron/mcp/server.cjs
 * → preload → useMcpBridge in WhiteboardApp) and sends the answer back. The
 * tool list and schemas are in electron/mcp/protocol.cjs. See docs/mcp.md.
 *
 * Claude writes the content; DigiDraw designs it: diagrams and presentations go
 * through the same composer as the AI dialog (sanitizeComposition →
 * composeDiagram), courses through the course builders, with no AI provider.
 * Changes go through the open editor (one undoable step each, autosaved), so
 * the board is opened first and the user watches Claude work.
 */
import {
  CaptureUpdateAction,
  convertToExcalidrawElements,
  exportToBlob,
  restoreElements,
} from '@excalidraw/excalidraw';
import type { ExcalidrawElement, ExcalidrawFrameLikeElement } from '@excalidraw/excalidraw/element/types';
import type { BinaryFiles } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { WhiteboardProject } from '@/types/whiteboard';
import { loadFiles } from '@/lib/storage';
import { orderSlides } from '@/lib/slides';
import { sanitizeComposition, countNodes, LAYOUTS, ROLES } from '@/lib/composition';
import { composeDiagram, loadTemplateFonts } from '@/lib/composer';
import { getVisualTemplate, VISUAL_TEMPLATES, withSlides } from '@/lib/visualTemplates';
import { buildSystemPrompt, getAiLanguage, getAiLength, isRtl } from '@/lib/aiOptions';
import { buildCoursePrompt, COURSE_KINDS, sanitizeCourse, type CourseKind } from '@/lib/courseContent';
import { buildCourse } from '@/lib/courseBuild';
import { TEMPLATES, TEMPLATE_CATEGORIES, templateElements, type BoardTemplate } from '@/lib/templates';
import { createDocument, listDocuments, loadDocumentContent, saveDocument } from '@/lib/documents';
import { documentStats, documentToHtml, htmlToDocument } from '@/lib/mcp/documentHtml';
import { currentEditor, waitForEditor, type EditorHandle } from '@/lib/mcp/editorHandle';
import type { McpAnswer } from '@/lib/mcp/desktop';

/** What the tools need from the app shell (WhiteboardApp). */
export interface McpAppContext {
  projects: () => WhiteboardProject[];
  /** The board on screen in the editor, or null on another screen. */
  openBoardId: () => string | null;
  openBoard: (id: string) => void;
  /** Adds an empty board and opens it; returns its id. */
  createBoard: (title: string) => string;
  renameBoard: (id: string, title: string) => void;
  /** The document open on the Documents screen ('' for none). */
  openDocumentId: () => string;
  openDocument: (id: string) => void;
}

class ToolError extends Error {}
type Args = Record<string, unknown>;

const str = (v: unknown, max = 500): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const round = (n: number) => Math.round(n * 10) / 10;
const DEFAULT_TEMPLATE = 'skairo';
const DEFAULT_SLIDES_TEMPLATE = 'nidStrip';

/* --------------------------------- boards --------------------------------- */

function findBoard(ctx: McpAppContext, id: string): WhiteboardProject {
  const board = ctx.projects().find(p => p.id === id);
  if (!board) throw new ToolError(`No board with id "${id}". Call list_boards for the ids.`);
  return board;
}

/** The board's elements: the live scene when it is open, otherwise what is saved. */
function boardElements(ctx: McpAppContext, id: string): readonly ExcalidrawElement[] {
  const editor = currentEditor();
  if (editor?.boardId === id && ctx.openBoardId() === id) return editor.api.getSceneElements();
  return findBoard(ctx, id).elements.filter(e => !e.isDeleted);
}

const resolveBoardId = (ctx: McpAppContext, args: Args): string => {
  const id = str(args.board_id, 100);
  if (id) return findBoard(ctx, id).id;
  const open = ctx.openBoardId();
  if (open) return open;
  throw new ToolError('No board is open in DigiDraw. Pass board_id (from list_boards) or call create_board first.');
};

/** Opens the board (making one when none is given or open) and waits for its editor. */
async function editorFor(ctx: McpAppContext, args: Args, newTitle: string): Promise<EditorHandle> {
  let id = str(args.board_id, 100);
  if (id) findBoard(ctx, id);
  else id = ctx.openBoardId() ?? ctx.createBoard(newTitle || 'Untitled board');
  if (ctx.openBoardId() !== id) ctx.openBoard(id);
  return waitForEditor(id);
}

const frames = (elements: readonly ExcalidrawElement[]) => orderSlides(elements);
const isFrame = (e: ExcalidrawElement): e is ExcalidrawFrameLikeElement => e.type === 'frame' || e.type === 'magicframe';

function describeElement(e: ExcalidrawElement, byId: Map<string, ExcalidrawElement>) {
  const out: Record<string, unknown> = { id: e.id, type: e.type, x: round(e.x), y: round(e.y), width: round(e.width), height: round(e.height) };
  if (e.angle) out.angle = round(e.angle);
  if (e.type === 'text') {
    out.text = e.text.slice(0, 1000);
    out.fontSize = e.fontSize;
    out.fontFamily = e.fontFamily;
    if (e.textAlign !== 'left') out.textAlign = e.textAlign;
  }
  const label = e.boundElements?.find(b => b.type === 'text');
  if (label) {
    const t = byId.get(label.id);
    if (t && t.type === 'text') out.label = { id: t.id, text: t.text.slice(0, 500), fontSize: t.fontSize };
  }
  if (isFrame(e)) out.name = e.name ?? '';
  if (e.type === 'arrow' || e.type === 'line') {
    const a = e as ExcalidrawElement & { startBinding?: { elementId: string } | null; endBinding?: { elementId: string } | null };
    if (a.startBinding) out.start = a.startBinding.elementId;
    if (a.endBinding) out.end = a.endBinding.elementId;
  }
  if (e.type !== 'text' && e.type !== 'frame') {
    out.strokeColor = e.strokeColor;
    if (e.backgroundColor !== 'transparent') out.backgroundColor = e.backgroundColor;
  } else if (e.type === 'text' && e.strokeColor !== '#1e1e1e') out.strokeColor = e.strokeColor;
  if (e.strokeStyle !== 'solid') out.strokeStyle = e.strokeStyle;
  if (e.opacity !== 100) out.opacity = e.opacity;
  if (e.frameId) out.frameId = e.frameId;
  if (e.groupIds.length) out.groupIds = e.groupIds;
  if (e.locked) out.locked = true;
  if (e.link) out.link = e.link;
  return out;
}

async function filesFor(ctx: McpAppContext, id: string, elements: readonly ExcalidrawElement[]): Promise<BinaryFiles> {
  const editor = currentEditor();
  if (editor?.boardId === id && ctx.openBoardId() === id) return editor.api.getFiles();
  const ids = elements.flatMap(e => (e.type === 'image' && e.fileId ? [e.fileId] : []));
  return ids.length ? loadFiles(ids) : {};
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/* ------------------------------ templates ids ------------------------------ */

const slug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .slice(0, 60);

/** Board templates have no ids: a slug of the title, made unique in the list's (fixed) order. */
let templateIds: Map<string, BoardTemplate> | null = null;
function templatesById(): Map<string, BoardTemplate> {
  if (templateIds) return templateIds;
  templateIds = new Map();
  for (const t of TEMPLATES) {
    const base = slug(t.title) || 'template';
    let id = base;
    for (let n = 2; templateIds.has(id); n++) id = `${base}-${n}`;
    templateIds.set(id, t);
  }
  return templateIds;
}

/* ------------------------------- the tools ------------------------------- */

function templateList(): string {
  return VISUAL_TEMPLATES.map(t => `- "${t.id}": ${t.name} (${t.format}): ${t.description}`).join('\n');
}

const SKIP_VISUALS = `PICTURES: not available here; do not use the role "visual" or the "image" field.`;

type Tool = (ctx: McpAppContext, args: Args) => Promise<McpAnswer>;

const TOOLS: Record<string, Tool> = {
  async list_boards(ctx) {
    const open = ctx.openBoardId();
    const boards = ctx.projects().map(p => {
      const live = p.id === open ? boardElements(ctx, p.id) : p.elements.filter(e => !e.isDeleted);
      return {
        id: p.id,
        title: p.title,
        category: p.category,
        updated: new Date(p.updatedAt).toISOString(),
        elements: live.length,
        slides: live.filter(isFrame).length,
        ...(p.isFavorite ? { favorite: true } : {}),
        ...(p.id === open ? { open: true } : {}),
      };
    });
    return { json: { boards } };
  },

  async read_board(ctx, args) {
    const id = resolveBoardId(ctx, args);
    const all = boardElements(ctx, id);
    const byId = new Map(all.map(e => [e.id, e]));
    const frameId = str(args.frame_id, 100);
    if (frameId && !all.some(e => e.id === frameId && isFrame(e))) throw new ToolError(`No frame "${frameId}" on this board.`);
    const shown = all.filter(e => {
      // Text inside a shape or on an arrow is listed with its container ("label").
      if (e.type === 'text' && e.containerId && byId.has(e.containerId)) return false;
      return !frameId || e.id === frameId || e.frameId === frameId;
    });
    const LIMIT = 700;
    const board = findBoard(ctx, id);
    return {
      json: {
        board: { id, title: board.title, background: board.appState?.viewBackgroundColor ?? '#ffffff' },
        slides: frames(all).map((f, i) => ({ slide: i + 1, id: f.id, name: (f as ExcalidrawFrameLikeElement).name ?? '', x: round(f.x), y: round(f.y), width: round(f.width), height: round(f.height) })),
        elements: shown.slice(0, LIMIT).map(e => describeElement(e, byId)),
        ...(shown.length > LIMIT ? { truncated: `${shown.length - LIMIT} more elements not listed: pass frame_id to read one slide.` } : {}),
      },
    };
  },

  async snapshot_board(ctx, args) {
    const id = resolveBoardId(ctx, args);
    const all = boardElements(ctx, id);
    if (!all.length) return { text: 'The board is empty.' };
    let frame: ExcalidrawFrameLikeElement | null = null;
    const frameId = str(args.frame_id, 100);
    if (frameId) {
      frame = (all.find(e => e.id === frameId && isFrame(e)) as ExcalidrawFrameLikeElement | undefined) ?? null;
      if (!frame) throw new ToolError(`No frame "${frameId}" on this board.`);
    } else if (typeof args.slide === 'number') {
      const list = frames(all);
      frame = (list[Math.round(args.slide) - 1] as ExcalidrawFrameLikeElement | undefined) ?? null;
      if (!frame) throw new ToolError(`The board has ${list.length} slide${list.length === 1 ? '' : 's'}.`);
    }
    const elements = frame ? all.filter(e => e.id === frame.id || e.frameId === frame.id) : all;
    const blob: Blob = await exportToBlob({
      elements,
      appState: { exportBackground: true, viewBackgroundColor: findBoard(ctx, id).appState?.viewBackgroundColor ?? '#ffffff', exportWithDarkMode: false },
      files: await filesFor(ctx, id, elements),
      maxWidthOrHeight: Math.min(2400, Math.max(200, num(args.max_size, 1400))),
      exportPadding: frame ? 0 : 24,
      exportingFrame: frame,
      mimeType: 'image/png',
    });
    return { image: { data: await blobToBase64(blob), mimeType: 'image/png' } };
  },

  async create_board(ctx, args) {
    const id = ctx.createBoard(str(args.title, 200) || 'Untitled board');
    await waitForEditor(id);
    return { json: { board_id: id }, text: 'The board is open in DigiDraw.' };
  },

  async open_board(ctx, args) {
    const id = findBoard(ctx, str(args.board_id, 100)).id;
    ctx.openBoard(id);
    await waitForEditor(id);
    return { text: `Opened "${findBoard(ctx, id).title}".` };
  },

  async rename_board(ctx, args) {
    const id = findBoard(ctx, str(args.board_id, 100)).id;
    const title = str(args.title, 200);
    if (!title) throw new ToolError('The title is empty.');
    ctx.renameBoard(id, title);
    return { text: `Renamed to "${title}".` };
  },

  async get_design_guide(_ctx, args) {
    const kind = args.kind === 'course' ? 'course' : args.kind === 'presentation' ? 'presentation' : 'diagram';
    const language = getAiLanguage(args.language);
    const length = getAiLength(args.length);
    if (kind === 'course') {
      const courseKind = COURSE_KINDS.includes(args.course_kind as CourseKind) ? (args.course_kind as CourseKind) : null;
      if (!courseKind) throw new ToolError('Pass course_kind: "handout", "lesson" or "strip".');
      return {
        text: `DigiDraw course guide (${courseKind}). Below is the brief DigiDraw gives its own AI. Write the course content as the JSON it describes and pass that JSON object as "content" to write_course with course_kind "${courseKind}". DigiDraw draws it in its course style. ${language === 'ar' ? '' : 'For an Arabic course, ask this guide again with language "ar" (it adds the Arabic - English term rules).'}

${buildCoursePrompt(courseKind, language, length, language === 'ar')}`,
      };
    }
    const slides = kind === 'presentation';
    const template = withSlides(getVisualTemplate(str(args.template, 60) || (slides ? DEFAULT_SLIDES_TEMPLATE : DEFAULT_TEMPLATE)), slides);
    return {
      text: `DigiDraw ${kind} guide, template "${template.id}". Below is the brief DigiDraw gives its own AI. Write the JSON it describes and pass the object as "composition" to ${slides ? 'create_presentation' : 'draw_diagram'} with template "${template.id}". DigiDraw lays it out, sizes the boxes and draws the arrows; you only decide the content and structure.
Visual templates (pass the id; ask this guide again for another one, since the format rules differ):
${templateList()}
Layouts: ${LAYOUTS.join(', ')}. Roles: ${ROLES.filter(r => r !== 'visual').join(', ')}.

${buildSystemPrompt(template, language, length)}
${SKIP_VISUALS}`,
    };
  },

  draw_diagram: (ctx, args) => drawComposition(ctx, args, false),
  create_presentation: (ctx, args) => drawComposition(ctx, args, true),

  async write_course(ctx, args) {
    const kind = COURSE_KINDS.includes(args.course_kind as CourseKind) ? (args.course_kind as CourseKind) : null;
    if (!kind) throw new ToolError('course_kind must be "handout", "lesson" or "strip".');
    const raw = typeof args.content === 'string' ? safeParse(args.content) : args.content;
    const text = JSON.stringify(raw ?? '');
    const rtl = /[؀-ۿ]/.test(text);
    const course = sanitizeCourse(kind, raw, rtl);
    if (!course) throw new ToolError(`The content does not match the ${kind} shape. Read get_design_guide with kind "course" and course_kind "${kind}".`);
    const title = (raw as { title?: unknown })?.title;
    const editor = await editorFor(ctx, args, typeof title === 'string' ? title : 'Course');
    // The course templates draw in Nunito: measure with it, not the fallback.
    await Promise.race([document.fonts.load('20px "Nunito"', `Aa ب ${text.slice(0, 60)}`).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
    const placed = editor.insert(buildCourse(course, rtl));
    return summary(editor, placed, 'Course drawn');
  },

  async list_templates(_ctx, args) {
    const category = str(args.category, 80).toLowerCase();
    const search = str(args.search, 80).toLowerCase();
    const list = [...templatesById()]
      .filter(([, t]) => !category || t.category.toLowerCase() === category)
      .filter(([id, t]) => !search || `${id} ${t.title} ${t.description}`.toLowerCase().includes(search))
      .map(([id, t]) => ({ id, title: t.title, category: t.category, description: t.description }));
    return { json: { categories: TEMPLATE_CATEGORIES, templates: list } };
  },

  async insert_template(ctx, args) {
    const template = templatesById().get(str(args.template_id, 80));
    if (!template) throw new ToolError(`No template "${str(args.template_id, 80)}". Call list_templates for the ids.`);
    const editor = await editorFor(ctx, args, template.title);
    const placed = editor.insert(templateElements(template));
    return summary(editor, placed, `Template "${template.title}" added`);
  },

  async add_elements(ctx, args) {
    const items = Array.isArray(args.elements) ? args.elements.filter(e => e && typeof e === 'object') : [];
    if (!items.length) throw new ToolError('Pass at least one element.');
    if (items.length > 500) throw new ToolError('At most 500 elements per call.');
    const editor = await editorFor(ctx, args, 'Untitled board');
    const taken = new Set(editor.api.getSceneElementsIncludingDeleted().map(e => e.id));
    const clash = items.map(e => (e as { id?: unknown }).id).find(id => typeof id === 'string' && taken.has(id));
    if (clash) throw new ToolError(`An element with id "${clash}" is already on the board: use another id, or update_elements to change it.`);
    // A frame at 0 makes the engine refit it to its children.
    const skeletons = items.map(e => {
      const s = { ...(e as Record<string, unknown>) };
      if (s.type === 'frame') {
        if (s.x === 0) s.x = 1;
        if (s.y === 0) s.y = 1;
      }
      return s;
    }) as unknown as ExcalidrawElementSkeleton[];
    let created: ExcalidrawElement[];
    try {
      created = convertToExcalidrawElements(skeletons, { regenerateIds: false }) as ExcalidrawElement[];
    } catch (error) {
      throw new ToolError(`The elements could not be drawn: ${error instanceof Error ? error.message : String(error)}`);
    }
    const placed = editor.insert(created, undefined, { place: args.position !== 'as_given' });
    return summary(editor, placed, 'Elements added');
  },

  async update_elements(ctx, args) {
    const updates = Array.isArray(args.updates) ? (args.updates as Args[]).filter(u => u && typeof u.id === 'string') : [];
    if (!updates.length) throw new ToolError('Pass updates: [{id, …changes}].');
    const editor = await editorFor(ctx, args, 'Untitled board');
    const { changed, missing } = applyUpdates(editor, updates);
    return { json: { updated: changed, ...(missing.length ? { not_found: missing } : {}) } };
  },

  async delete_elements(ctx, args) {
    const ids = Array.isArray(args.ids) ? args.ids.filter((v): v is string => typeof v === 'string') : [];
    if (!ids.length) throw new ToolError('Pass ids.');
    const editor = await editorFor(ctx, args, 'Untitled board');
    const scene = editor.api.getSceneElementsIncludingDeleted();
    const gone = new Set(ids.filter(id => scene.some(e => e.id === id && !e.isDeleted)));
    if (args.with_children === true) for (const e of scene) if (e.frameId && gone.has(e.frameId)) gone.add(e.id);
    // Labels go with their shapes and arrows.
    for (const e of scene) if (e.type === 'text' && e.containerId && gone.has(e.containerId)) gone.add(e.id);
    const now = Date.now();
    editor.api.updateScene({
      elements: scene.map(e => (gone.has(e.id) ? ({ ...e, isDeleted: true, version: e.version + 1, versionNonce: nonce(), updated: now } as ExcalidrawElement) : e)),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    const missing = ids.filter(id => !gone.has(id));
    return { json: { deleted: gone.size, ...(missing.length ? { not_found: missing } : {}) } };
  },

  async list_documents(_ctx, args) {
    const search = str(args.search, 80).toLowerCase();
    const docs = (await listDocuments())
      .filter(d => !search || `${d.title} ${d.preview}`.toLowerCase().includes(search))
      .map(d => ({ id: d.id, title: d.title, words: d.words, updated: new Date(d.updatedAt).toISOString(), preview: d.preview.slice(0, 160) }));
    return { json: { documents: docs } };
  },

  async read_document(_ctx, args) {
    const meta = await findDocument(str(args.document_id, 100));
    const html = documentToHtml(await loadDocumentContent(meta.id));
    return {
      json: { id: meta.id, title: meta.title, words: meta.words },
      text: `${html}\n\n(Pictures appear as src="digidraw-image:N" and drawings as <figure data-type="drawing" data-ref="N">: keep those tags unchanged in update_document to keep them.)`,
    };
  },

  async create_document(ctx, args) {
    const html = typeof args.html === 'string' ? args.html : '';
    const content = htmlToDocument(html);
    const meta = await createDocument(str(args.title, 200) || 'Untitled document', content);
    await saveDocument(meta.id, documentStats(content));
    ctx.openDocument(meta.id);
    return { json: { document_id: meta.id }, text: 'The document is open in DigiDraw.' };
  },

  async update_document(ctx, args) {
    const meta = await findDocument(str(args.document_id, 100));
    const html = typeof args.html === 'string' ? args.html : null;
    const title = str(args.title, 200);
    if (html === null && !title) throw new ToolError('Pass html and/or title.');
    // An open document saves its own copy when closed: close it first so it doesn't overwrite this change.
    const wasOpen = ctx.openDocumentId() === meta.id;
    if (wasOpen) {
      ctx.openDocument('');
      await new Promise(r => setTimeout(r, 700));
    }
    const patch: Parameters<typeof saveDocument>[1] = title ? { title } : {};
    if (html !== null) {
      const previous = await loadDocumentContent(meta.id);
      const next = htmlToDocument(html, previous);
      const content = args.mode === 'append' ? { ...previous, content: [...(previous.content ?? []), ...(next.content ?? [])] } : next;
      Object.assign(patch, { content }, documentStats(content));
    }
    await saveDocument(meta.id, patch);
    ctx.openDocument(meta.id);
    return { text: `Saved "${title || meta.title}". It is open in DigiDraw.` };
  },
};

/* -------------------------------- helpers -------------------------------- */

function safeParse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    throw new ToolError('The JSON could not be read.');
  }
}

const nonce = () => Math.floor(Math.random() * 2 ** 31);

async function findDocument(id: string) {
  const meta = (await listDocuments()).find(d => d.id === id);
  if (!meta) throw new ToolError(`No document with id "${id}". Call list_documents for the ids.`);
  return meta;
}

async function drawComposition(ctx: McpAppContext, args: Args, slides: boolean): Promise<McpAnswer> {
  const raw = typeof args.composition === 'string' ? safeParse(args.composition) : args.composition;
  if (!raw || typeof raw !== 'object') throw new ToolError('Pass the composition object (see get_design_guide).');
  const composition = sanitizeComposition(raw);
  if (!countNodes(composition)) throw new ToolError('The composition has no nodes. Read get_design_guide for the shape.');
  const template = withSlides(getVisualTemplate(str(args.template, 60) || (slides ? DEFAULT_SLIDES_TEMPLATE : DEFAULT_TEMPLATE)), slides);
  const text = JSON.stringify(raw).slice(0, 4000);
  const rtl = isRtl(getAiLanguage(args.language), text);
  const editor = await editorFor(ctx, args, composition.title);
  await loadTemplateFonts(template, `${composition.title} ${text.slice(0, 120)}`);
  const elements = composeDiagram(composition, template, rtl);
  if (!elements.length) throw new ToolError('Nothing could be drawn from this composition.');
  const placed = editor.insert(elements);
  return summary(editor, placed, slides ? 'Presentation added' : 'Diagram added');
}

function summary(editor: EditorHandle, placed: ExcalidrawElement[], what: string): McpAnswer {
  const slideIds = new Set(placed.filter(isFrame).map(f => f.id));
  const ordered = frames(editor.api.getSceneElements()).filter(f => slideIds.has(f.id));
  return {
    json: {
      board_id: editor.boardId,
      added: placed.length,
      ...(ordered.length ? { slides: ordered.map(f => ({ id: f.id, name: (f as ExcalidrawFrameLikeElement).name ?? '' })) } : {}),
    },
    text: `${what} to the board. Call snapshot_board${ordered.length ? ' (with a slide number)' : ''} to check how it looks.`,
  };
}

/** Changes the tool may make, per key: everything else is ignored. */
const EDITABLE = ['x', 'y', 'width', 'height', 'angle', 'strokeColor', 'backgroundColor', 'fillStyle', 'strokeWidth', 'strokeStyle', 'roughness', 'opacity', 'fontSize', 'fontFamily', 'textAlign', 'verticalAlign', 'name', 'locked', 'link'] as const;

function applyUpdates(editor: EditorHandle, updates: Args[]): { changed: number; missing: string[] } {
  const scene = editor.api.getSceneElementsIncludingDeleted();
  const byId = new Map(scene.map(e => [e.id, e]));
  const next = new Map<string, ExcalidrawElement>();
  const missing: string[] = [];
  const now = Date.now();
  const touch = (e: ExcalidrawElement, patch: Record<string, unknown>) => {
    const base = next.get(e.id) ?? e;
    next.set(e.id, { ...base, ...patch, version: base.version + 1, versionNonce: nonce(), updated: now } as ExcalidrawElement);
  };
  for (const u of updates) {
    const el = byId.get(u.id as string);
    if (!el || el.isDeleted) {
      missing.push(u.id as string);
      continue;
    }
    const patch: Record<string, unknown> = {};
    for (const key of EDITABLE) if (u[key] !== undefined) patch[key] = u[key];
    if (typeof u.text === 'string' && el.type === 'text') Object.assign(patch, { text: u.text, originalText: u.text });
    touch(el, patch);
    // Moving a shape moves its label; moving a frame moves what is in it.
    const dx = typeof patch.x === 'number' ? patch.x - el.x : 0;
    const dy = typeof patch.y === 'number' ? patch.y - el.y : 0;
    if (dx || dy) {
      for (const other of scene) {
        if (other.isDeleted || other.id === el.id) continue;
        const inside = other.frameId === el.id || (other.type === 'text' && other.containerId === el.id);
        const labelOfChild = other.type === 'text' && other.containerId && byId.get(other.containerId)?.frameId === el.id;
        if (inside || labelOfChild) {
          const cur = next.get(other.id) ?? other;
          touch(other, { x: cur.x + dx, y: cur.y + dy });
        }
      }
    }
  }
  if (!next.size) return { changed: 0, missing };
  // Re-measure changed text, with the containers it sits in.
  const related = new Map(next);
  for (const e of next.values()) {
    if (e.type === 'text' && e.containerId && !related.has(e.containerId)) {
      const c = byId.get(e.containerId);
      if (c) related.set(c.id, c);
    }
  }
  const measured = restoreElements([...related.values()], null, { refreshDimensions: true, repairBindings: true });
  const final = new Map(measured.map(e => [e.id, e as ExcalidrawElement]));
  editor.api.updateScene({
    elements: scene.map(e => final.get(e.id) ?? e),
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
  // Show the user what changed.
  editor.api.scrollToContent([...final.values()], { fitToViewport: true, viewportZoomFactor: 0.7, animate: true });
  return { changed: updates.length - missing.length, missing };
}

/** Runs one tool. Expected problems come back as messages for Claude, not stack traces. */
export async function runMcpTool(ctx: McpAppContext, name: string, args: Args): Promise<McpAnswer> {
  const tool = TOOLS[name];
  if (!tool) throw new ToolError(`Unknown tool: ${name}`);
  try {
    return await tool(ctx, args ?? {});
  } catch (error) {
    if (error instanceof ToolError) throw error;
    console.error(`[mcp] ${name} failed`, error);
    throw new Error(`${name} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}
