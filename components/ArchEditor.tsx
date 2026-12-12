'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Excalidraw,
  MainMenu,
  WelcomeScreen,
  CaptureUpdateAction,
  getCommonBounds,
  getNonDeletedElements,
  hashElementsVersion,
  restoreElements,
  DefaultSidebar,
  Sidebar,
  useHandleLibrary,
  loadFromBlob,
} from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
// Must come after Excalidraw's stylesheet so the DigiDraw skin wins.
import './editor-theme.css';
import type {
  AppState,
  BinaryFileData,
  BinaryFiles,
  ExcalidrawImperativeAPI,
  ExcalidrawInitialDataState,
} from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement, OrderedExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import {
  ArrowLeft,
  FolderKanban,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutTemplate,
  EyeOff,
  SlidersHorizontal,
  Library as LibraryIcon,
  Lock,
  LockOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Moon,
  PenLine,
  Play,
  Presentation,
  Sparkles,
  Sun,
  X,
  Zap,
  Undo2,
  Trash2,
  Check,
  FolderOpen,
  Download,
} from 'lucide-react';
import type { SavedAppState, WhiteboardProject } from '@/types/whiteboard';
import type { DiagramSpec } from '@/lib/diagramSpec';
import { loadFiles, saveFiles } from '@/lib/storage';
import { orderSlides } from '@/lib/slides';
import { isAllowedLibraryUrl, libraryAdapter, libraryMigrationAdapter } from '@/lib/libraryStore';
import LibraryRecommendations from '@/components/LibraryRecommendations';
import ArchLibrary from '@/components/ArchLibrary';
import {
  LIBRARY_TAB,
  addPack,
  describeLibraryUrl,
  loadPacks,
  openLibraryTab,
  onPendingLibraryImport,
  takePendingLibraryImport,
} from '@/lib/libraryPacks';
import AiDiagramModal from '@/components/AiDiagramModal';
import TemplateDialog from '@/components/TemplateDialog';
import { templateElements } from '@/lib/templates';
import AiPen from '@/components/AiPen';
import { collectDiagram, makeWalkthrough, WalkthroughError } from '@/lib/walkthrough';
import TextFormatBar from '@/components/TextFormatBar';
import VisualizePanel from '@/components/VisualizePanel';
import LaserOverlay from '@/components/LaserOverlay';
import SlideMask from '@/components/SlideMask';
import SpotlightOverlay from '@/components/SpotlightOverlay';
import PresentToolsMenu, { EXCALIDRAW_TOOL, INK_COLORS, isDrawTool, type PresentAction, type PresentTool } from '@/components/PresentToolsMenu';

import ToolbarDragHandle from '@/components/ToolbarDragHandle';
import { useAppearance } from '@/lib/appearance';
import { realignNidRows } from '@/lib/nidStyle';
import { fitScene } from '@/lib/textFit';
import { syncHighlights } from '@/lib/textHighlight';
import { syncLists } from '@/lib/textLists';
import { DEFAULT_FORMAT } from '@/lib/textStyles';
import { watchBrandText } from '@/lib/brandText';
import { BOARD_ACCEPT, downloadScene } from '@/lib/boardExport';
import { registerEditor } from '@/lib/mcp/editorHandle';

export interface SavePayload {
  elements: ExcalidrawElement[];
  appState: SavedAppState;
  /** false when only the viewport (scroll/zoom) changed */
  contentChanged: boolean;
}

interface ArchEditorProps {
  project: WhiteboardProject;
  isDarkMode: boolean;
  presenting: boolean;
  focusMode: boolean;
  onToggleFocus: () => void;
  /** The app sidebar beside the editor (hidden when a board opens). */
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onToggleDarkMode: () => void;
  onSave: (projectId: string, payload: SavePayload) => void;
  onTitleChange: (title: string) => void;
  onBack: () => void;
  onStartPresentation: () => void;
  onExitPresentation: () => void;
  /**
   * Opened from a document to edit a drawing block (components/DocumentDrawing.tsx):
   * no sidebar, My whiteboards, Present or Focus; a Done button returns to the document.
   */
  embedded?: { onDone: () => void; startWith?: 'ai' | 'templates' };
}

const SAVE_DELAY_MS = 400;

/** Slide show on/off while presenting ('0' = off; on by default). */
const SLIDE_SHOW_KEY = 'skairo_slide_show_v1';

export default function ArchEditor({
  project,
  isDarkMode,
  presenting,
  focusMode,
  onToggleFocus,
  sidebarOpen,
  onToggleSidebar,
  onToggleDarkMode,
  onSave,
  onTitleChange,
  onBack,
  onStartPresentation,
  onExitPresentation,
  embedded,
}: ArchEditorProps) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const [aiOpen, setAiOpen] = useState(embedded?.startWith === 'ai');
  /** Text the Visualize panel is open on (null: closed). */
  const [visualizeText, setVisualizeText] = useState<string | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(embedded?.startWith === 'templates');
  /** AI Pen drag-a-box mode. */
  const [penDrawing, setPenDrawing] = useState(false);
  const [penPromptOpen, setPenPromptOpen] = useState(false);
  const { appName } = useAppearance();
  const [title, setTitle] = useState(project.title);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  // Presentation state
  const [slides, setSlides] = useState<ExcalidrawElement[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  /* Presenter tool (right-click menu): pointer, laser, spotlight, or a drawing tool.
   * Drawing tools turn Excalidraw's view mode off; what is drawn is temporary:
   * the scene is snapshotted before the first stroke and restored on exit. */
  const [presentTool, setPresentTool] = useState<PresentTool>('pointer');
  const [ink, setInk] = useState(INK_COLORS[0]);
  const [presentMenu, setPresentMenu] = useState(false);
  const [hasDrawings, setHasDrawings] = useState(false);
  const drawSnapshot = useRef<{ elements: readonly ExcalidrawElement[]; hash: number; style: Partial<AppState> } | null>(null);
  const laserOn = presentTool === 'laser';
  const drawing = presenting && isDrawTool(presentTool);
  const savedFrameRendering = useRef<AppState['frameRendering'] | null>(null);
  /** The current slide was zoomed out to fit (an oversized walkthrough slide). */
  const autoFitted = useRef(false);
  /** The walkthrough (deck id) of the slide on screen, if any. */
  const shownDeck = useRef<string | null>(null);
  /** Re-shows the first slide once the presentation layout has settled (cancelled by moving on). */
  const startRefit = useRef<number | undefined>(undefined);
  /** Slide show (button beside the laser): one slide at a time, changed in place. Remembered. */
  const [slideShow, setSlideShow] = useState(() => {
    try {
      return localStorage.getItem(SLIDE_SHOW_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const slideShowRef = useRef(slideShow);

  // Autosave bookkeeping
  const lastElementsHash = useRef<number | null>(null);
  const lastViewSig = useRef('');
  const pendingSave = useRef<(() => void) | null>(null);
  const pendingContentChanged = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const persistedFileIds = useRef(new Set<string>());
  const presentingRef = useRef(presenting);
  useEffect(() => {
    presentingRef.current = presenting;
  }, [presenting]);

  // A board opened for the first time (no saved view, e.g. fresh from a template) is
  // zoomed to fit once, so big templates show whole instead of their top-left corner.
  const fittedOnce = useRef(false);
  useEffect(() => {
    if (!api || fittedOnce.current) return;
    fittedOnce.current = true;
    const a = project.appState ?? {};
    if (a.scrollX !== undefined && a.scrollY !== undefined) return;
    // initialData loads asynchronously: wait (up to ~1 s) for the scene to arrive.
    let frame = 0;
    let tries = 0;
    const tick = () => {
      const els = api.getSceneElements();
      if (els.length) api.scrollToContent(els, { fitToViewport: true, viewportZoomFactor: 0.85, animate: false });
      else if (++tries < 60) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [api, project.appState]);

  // Loaded once per mount; the parent remounts this component per board (key = project id).
  const [initialData] = useState(() => async (): Promise<ExcalidrawInitialDataState> => {
    const fileIds = project.elements
      .map(el => (el.type === 'image' ? el.fileId : null))
      .filter((id): id is NonNullable<typeof id> => !!id);
    const files = await loadFiles(fileIds);
    Object.keys(files).forEach(id => persistedFileIds.current.add(id));
    const a = project.appState ?? {};
    const hasView = a.scrollX !== undefined && a.scrollY !== undefined;
    return {
      elements: project.elements,
      files,
      scrollToContent: !hasView,
      appState: {
        viewBackgroundColor: a.viewBackgroundColor ?? '#ffffff',
        gridModeEnabled: a.gridModeEnabled ?? false,
        // New text starts in the text panel's default font (lib/textStyles.ts).
        currentItemFontFamily: DEFAULT_FORMAT.fontFamily,
        ...(hasView
          ? { scrollX: a.scrollX, scrollY: a.scrollY, zoom: { value: (a.zoom ?? 1) as AppState['zoom']['value'] } }
          : {}),
      },
    };
  });

  // Board files: DigiDraw's own Open / Save to file (.digidraw, older .excalidraw
  // files open too) in place of the engine's, which only knows its own extension.
  const openFileRef = useRef<HTMLInputElement>(null);
  const openBoardFile = async (file: File) => {
    if (!api) return;
    if (
      getNonDeletedElements(api.getSceneElements()).length &&
      !window.confirm(`Open "${file.name}"? It replaces what is on this board (Undo brings it back).`)
    )
      return;
    try {
      const data = await loadFromBlob(file, api.getAppState(), api.getSceneElements());
      const files = Object.values(data.files ?? {});
      if (files.length) api.addFiles(files);
      api.updateScene({
        elements: data.elements,
        appState: { viewBackgroundColor: data.appState.viewBackgroundColor },
        captureUpdate: CaptureUpdateAction.IMMEDIATELY,
      });
      api.scrollToContent(undefined, { fitToContent: true });
    } catch {
      api.setToast({ message: `"${file.name}" isn't a DigiDraw board file.`, closable: true, duration: 5000 });
    }
  };
  const saveBoardFile = () => {
    if (!api) return;
    const elements = getNonDeletedElements(api.getSceneElements());
    const used = new Set(elements.flatMap(el => (el.type === 'image' && el.fileId ? [el.fileId as string] : [])));
    const files = Object.fromEntries(Object.entries(api.getFiles()).filter(([id]) => used.has(id)));
    downloadScene(title, elements, files, api.getAppState().viewBackgroundColor);
  };
  const fileActions = useRef({ open: () => {}, save: () => {} });
  useEffect(() => {
    fileActions.current = { open: () => openFileRef.current?.click(), save: saveBoardFile };
  });
  // ⌘/Ctrl+O and ⌘/Ctrl+S would run the engine's own open / save (its file type): use ours.
  useEffect(() => {
    if (!api) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== 'o' && k !== 's') return;
      if (api.getAppState().viewModeEnabled) return;
      e.preventDefault();
      e.stopPropagation();
      if (k === 'o') fileActions.current.open();
      else fileActions.current.save();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [api]);

  // The engine's own UI strings never show its name (lib/brandText.ts).
  useEffect(() => (api ? watchBrandText(document.body) : undefined), [api]);

  const flushSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const fn = pendingSave.current;
    pendingSave.current = null;
    fn?.();
  }, []);

  // Opened from a document: give the canvas the keyboard, so the tool shortcuts work at once.
  const isEmbedded = !!embedded;
  const embeddedDialog = embedded?.startWith;
  useEffect(() => {
    if (!api || !isEmbedded || embeddedDialog) return;
    canvasAreaRef.current?.querySelector<HTMLElement>('.excalidraw-container')?.focus();
  }, [api, isEmbedded, embeddedDialog]);

  // Save anything pending when leaving the board.
  useEffect(() => flushSave, [flushSave]);

  const handleChange = useCallback(
    (elements: readonly OrderedExcalidrawElement[], appState: AppState, files: BinaryFiles) => {
      if (presentingRef.current) return; // presentation zoom/scroll is not saved

      const elementsHash = hashElementsVersion(elements);
      const viewSig = `${appState.scrollX}|${appState.scrollY}|${appState.zoom.value}|${appState.viewBackgroundColor}|${appState.gridModeEnabled}`;

      // First change after load only establishes the baseline.
      if (lastElementsHash.current === null) {
        lastElementsHash.current = elementsHash;
        lastViewSig.current = viewSig;
        return;
      }
      const contentChanged = elementsHash !== lastElementsHash.current;
      if (!contentChanged && viewSig === lastViewSig.current) return;
      lastElementsHash.current = elementsHash;
      lastViewSig.current = viewSig;

      const newFiles = Object.values(files).filter(f => !persistedFileIds.current.has(f.id));
      pendingContentChanged.current = pendingContentChanged.current || contentChanged;

      pendingSave.current = () => {
        if (newFiles.length) {
          newFiles.forEach(f => persistedFileIds.current.add(f.id));
          void saveFiles(newFiles);
        }
        onSave(project.id, {
          elements: getNonDeletedElements(elements) as ExcalidrawElement[],
          appState: {
            viewBackgroundColor: appState.viewBackgroundColor,
            scrollX: appState.scrollX,
            scrollY: appState.scrollY,
            zoom: appState.zoom.value,
            gridModeEnabled: appState.gridModeEnabled,
          },
          contentChanged: pendingContentChanged.current,
        });
        pendingContentChanged.current = false;
        setSaveState('saved');
      };
      if (contentChanged) setSaveState('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(flushSave, SAVE_DELAY_MS);
    },
    [flushSave, onSave, project.id],
  );

  // Labels created outside the editor (templates, migrated boards) were measured
  // before Excalidraw's hand-drawn font was available, so they can be too narrow.
  // Excalidraw only repaints when its fonts load, so re-measure text then.
  useEffect(() => {
    if (!api) return;
    const remeasure = () => {
      const current = api.getSceneElementsIncludingDeleted();
      if (!current.some(el => el.type === 'text' && !el.isDeleted)) return;
      const remeasured = restoreElements(current, null, { refreshDimensions: true, repairBindings: true });
      api.updateScene({
        // Multi-colour text rows (Nid Academy pieces) are re-spaced after measuring.
        elements: realignNidRows(remeasured) ?? remeasured,
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    };
    document.fonts.addEventListener('loadingdone', remeasure);
    const timer = setTimeout(remeasure, 600); // in case fonts were already loaded
    return () => {
      document.fonts.removeEventListener('loadingdone', remeasure);
      clearTimeout(timer);
    };
  }, [api]);

  // Wrapped (fixed-width) text boxes shrink to their content, keeping the width the
  // user chose as the wrap width; the box being edited is widened back while typing.
  // See lib/textFit.ts. Runs after changes settle, never during a drag or resize.
  useEffect(() => {
    if (!api) return;
    const seen = new Map<string, number>();
    let raf = 0;
    const run = () => {
      raf = 0;
      const st = api.getAppState();
      if (st.viewModeEnabled || st.isResizing || st.isRotating || st.selectedElementsAreBeingDragged || st.cursorButton === 'down') return;
      const editingId = st.editingTextElement?.id ?? null;
      // Lists (the format panel's bullets / numbers) get their markers and numbering
      // put right once a text is no longer being typed: lib/textLists.ts.
      const scene = api.getSceneElementsIncludingDeleted();
      const listed = syncLists(scene, editingId);
      const relisted = listed ? (restoreElements(listed, null, { refreshDimensions: true, repairBindings: true }) as typeof scene) : null;
      const fitted = fitScene(relisted ?? scene, editingId, seen) ?? relisted;
      // Highlight boxes (the format panel's highlighter) follow their text: lib/textHighlight.ts.
      const next = syncHighlights(fitted ?? scene) ?? fitted;
      if (next) api.updateScene({ elements: next, captureUpdate: CaptureUpdateAction.NEVER });
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    schedule();
    const off = api.onChange(schedule);
    // Fonts change text widths: measure again once they load.
    const onFonts = () => {
      seen.clear();
      schedule();
    };
    document.fonts.addEventListener('loadingdone', onFonts);
    return () => {
      off();
      cancelAnimationFrame(raf);
      document.fonts.removeEventListener('loadingdone', onFonts);
    };
  }, [api]);

  // Shape library: persisted in IndexedDB, and imports libraries sent back from
  // libraries.excalidraw.com ("Add to Excalidraw" → #addLibrary=… in the URL).
  useHandleLibrary({
    excalidrawAPI: api,
    adapter: libraryAdapter,
    migrationAdapter: libraryMigrationAdapter,
    validateLibraryUrl: isAllowedLibraryUrl,
  });

  // A library sent back from the catalog is installed as its own pack.
  // (lib/libraryPacks.ts claims the #addLibrary hash before Excalidraw sees it.)
  useEffect(() => {
    if (!api) return;
    const run = async () => {
      const url = takePendingLibraryImport();
      if (!url) return;
      await loadPacks();
      if (!isAllowedLibraryUrl(url)) return;
      const meta = describeLibraryUrl(url);
      if (!window.confirm(`Add "${meta.name}" to your library?`)) return;
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        await addPack(api, { id: meta.source, name: meta.name, author: meta.author }, await res.blob());
      } catch (e) {
        console.error('Failed to import library', e);
        window.alert(`Couldn't add "${meta.name}". Please try again.`);
      }
    };
    void run();
    return onPendingLibraryImport(() => void run());
  }, [api]);

  /* ----------------------------- AI insert ----------------------------- */

  /** Adds elements beside the board content (`place: false` keeps their coordinates); returns them as added. */
  const insertElements = useCallback(
    (created: ExcalidrawElement[], files?: BinaryFileData[], options?: { place?: boolean }): ExcalidrawElement[] => {
      if (!api || !created.length) return [];
      // Pictures first, so the image elements find their data when drawn (saved to IndexedDB by onChange).
      if (files?.length) api.addFiles(files);
      const existing = api.getSceneElements();
      let placed = created;
      if (existing.length && options?.place !== false) {
        // Place the new content to the right of the board, vertically centred on it.
        const [, minY, maxX, maxY] = getCommonBounds(existing);
        const [cMinX, cMinY, , cMaxY] = getCommonBounds(created);
        // A walkthrough keeps the board as far away as its slides are from each other,
        // so the board doesn't show beside its first slides when presenting.
        const deck = created
          .filter(e => e.type === 'frame' && (e.customData as { skairoDeck?: string } | undefined)?.skairoDeck)
          .sort((a, b) => a.y - b.y || a.x - b.x);
        const deckGap = deck.length > 1 && deck[1].y === deck[0].y ? Math.abs(deck[1].x - deck[0].x) - deck[0].width : 0;
        const dx = maxX + Math.max(200, deckGap) - cMinX;
        const dy = (minY + maxY) / 2 - (cMinY + cMaxY) / 2;
        placed = created.map(el => ({ ...el, x: el.x + dx, y: el.y + dy }) as ExcalidrawElement);
      }
      // Measure text with the loaded fonts, then re-space multi-colour rows (explainer and Nid pieces).
      const measured = restoreElements(placed, null, { refreshDimensions: true, repairBindings: true });
      placed = realignNidRows(measured) ?? measured;
      api.updateScene({
        elements: [...api.getSceneElementsIncludingDeleted(), ...placed],
        captureUpdate: CaptureUpdateAction.IMMEDIATELY, // undoable
      });
      api.scrollToContent(placed, { fitToViewport: true, viewportZoomFactor: 0.8, animate: true });
      return placed;
    },
    [api],
  );

  // Claude (MCP) edits the board on screen through this editor; drawings inside documents are left out.
  useEffect(() => {
    if (!api || isEmbedded) return;
    return registerEditor({ boardId: project.id, api, insert: insertElements });
  }, [api, isEmbedded, project.id, insertElements]);

  /** ▶ Walkthrough: the selected diagram as numbered step slides, added beside the board. */
  const makeWalkthroughFrom = useCallback(
    (ids: string[]) => {
      if (!api) return;
      const { elements, title: name } = collectDiagram(api.getSceneElements(), ids);
      const rtl = elements.some(e => e.type === 'text' && /[\u0600-\u06FF]/.test(e.text));
      try {
        const created = makeWalkthrough(elements, { title: name, rtl });
        insertElements(created);
        const steps = created.filter(e => e.type === 'frame').length - 1;
        api.setToast({ message: `Walkthrough added: ${steps} steps after an overview. Press Present to play it.`, closable: true, duration: 5000 });
      } catch (err) {
        if (!(err instanceof WalkthroughError)) throw err;
        api.setToast({ message: err.message, closable: true, duration: 4000 });
      }
    },
    [api, insertElements],
  );

  /* ---------------------------- Presentation --------------------------- */

  /** Puts the board back as it was before the presenter drew on it. */
  const restoreDrawings = useCallback(
    (keepSnapshot = false) => {
      const snap = drawSnapshot.current;
      if (!api || !snap) return;
      api.updateScene({
        elements: snap.elements,
        ...(keepSnapshot ? {} : { appState: snap.style as AppState }),
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      api.history.clear();
      if (!keepSnapshot) drawSnapshot.current = null;
      setHasDrawings(false);
    },
    [api],
  );

  const goToSlide = useCallback(
    (idx: number, list = slides) => {
      if (!api) return;
      const target = list[idx];
      const all = api.getSceneElements();
      if (!target && !all.length) return;
      // Centred at the current zoom (100% when the presentation starts), not fitted.
      // A walkthrough slide (as wide as its diagram) that doesn't fit the screen at
      // 100% is fitted instead; the next ordinary slide goes back to 100%.
      const { width, height } = api.getAppState();
      const deck = (target?.customData as { skairoDeck?: string } | undefined)?.skairoDeck;
      const show = slideShowRef.current;
      // In a slide show every slide must fit (the rest of the board is covered).
      const tooBig = !!target && (!!deck || show) && (target.width > width * 0.96 || target.height > height * 0.96);
      if (!tooBig && autoFitted.current) {
        api.updateScene({ appState: { zoom: { value: 1 as AppState['zoom']['value'] } }, captureUpdate: CaptureUpdateAction.NEVER });
      }
      autoFitted.current = tooBig;
      // Within one walkthrough the slides are the same diagram in the same place, so
      // the view jumps instead of gliding: like a slide show, the slide stays and
      // only the next part lights up.
      // In a slide show every change is in place.
      const sameDeck = !!deck && deck === shownDeck.current;
      shownDeck.current = deck ?? null;
      api.scrollToContent(target ?? all, { fitToViewport: tooBig, viewportZoomFactor: 0.96, animate: !sameDeck && !show, duration: 400 });
    },
    [api, slides],
  );

  useEffect(() => {
    if (!api) return;
    if (presenting) {
      const list = orderSlides(api.getSceneElements());
      shownDeck.current = null;
      const fr = api.getAppState().frameRendering;
      savedFrameRendering.current = fr;
      api.updateScene({
        appState: { frameRendering: { ...fr, name: false, outline: false } },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      // Presentations start at 100% zoom. Wait a frame so view mode has applied before centring.
      api.updateScene({ appState: { zoom: { value: 1 as AppState['zoom']['value'] } }, captureUpdate: CaptureUpdateAction.NEVER });
      requestAnimationFrame(() => goToSlide(0, list));
      // The canvas is still growing as the header hides: show the first slide again
      // once the layout has settled, so it is sized like the others.
      startRefit.current = window.setTimeout(() => goToSlide(0, list), 300);
    } else if (savedFrameRendering.current) {
      restoreDrawings();
      api.updateScene({
        appState: { frameRendering: savedFrameRendering.current },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      savedFrameRendering.current = null;
      api.setActiveTool({ type: 'selection' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presenting, api]);

  /* Presentation controls (menu, zoom, slide bar, tip) are hidden while presenting.
   * The toggle button in the bottom-right corner shows and hides them. */
  const [controlsShown, setControlsShown] = useState(false);
  /* The lock button (off when a presentation starts) locks the view: mouse drags,
   * wheel and pinch don't pan or zoom, so drawing over the slides with an external
   * screen annotation tool doesn't move them. Slides change with the keys and buttons. */
  const [viewLocked, setViewLocked] = useState(false);

  const startPresentation = useCallback(() => {
    flushSave();
    setControlsShown(false);
    presentingRef.current = true;
    setSlides(api ? orderSlides(api.getSceneElements()) : []);
    setSlideIdx(0);
    setPresentTool('pointer');
    setPresentMenu(false);
    setHasDrawings(false);
    setViewLocked(false);
    onStartPresentation();
  }, [api, flushSave, onStartPresentation]);

  const exitPresentation = useCallback(() => {
    restoreDrawings();
    setPresentTool('pointer');
    setPresentMenu(false);
    onExitPresentation();
  }, [onExitPresentation, restoreDrawings]);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!slides.length) return;
      window.clearTimeout(startRefit.current);
      const next = Math.min(slides.length - 1, Math.max(0, slideIdx + dir));
      setSlideIdx(next);
      goToSlide(next);
    },
    [slides, slideIdx, goToSlide],
  );

  const toggleSlideShow = useCallback(() => {
    const next = !slideShowRef.current;
    slideShowRef.current = next;
    setSlideShow(next);
    try {
      localStorage.setItem(SLIDE_SHOW_KEY, next ? '1' : '0');
    } catch {
      /* private mode: not remembered */
    }
    // Re-show the current slide the new way (fitted when needed, or back to 100%).
    if (!next && autoFitted.current && api) {
      autoFitted.current = false;
      api.updateScene({ appState: { zoom: { value: 1 as AppState['zoom']['value'] } }, captureUpdate: CaptureUpdateAction.NEVER });
    }
    goToSlide(slideIdx);
  }, [api, goToSlide, slideIdx]);

  // Our own laser (LaserOverlay): Excalidraw's laser pans the view in view mode.
  const toggleLaser = useCallback(() => setPresentTool(t => (t === 'laser' ? 'pointer' : 'laser')), []);

  // A drawing tool: snapshot the board once, set the ink, then pick Excalidraw's tool
  // (a frame later, once view mode is off). The tool stays selected after each shape.
  useEffect(() => {
    if (!api || !drawing) return;
    const exTool = EXCALIDRAW_TOOL[presentTool]!;
    if (!drawSnapshot.current) {
      const s = api.getAppState();
      const elements = api.getSceneElementsIncludingDeleted();
      drawSnapshot.current = {
        elements,
        hash: hashElementsVersion(elements),
        style: {
          currentItemStrokeColor: s.currentItemStrokeColor,
          currentItemBackgroundColor: s.currentItemBackgroundColor,
          currentItemStrokeWidth: s.currentItemStrokeWidth,
          currentItemOpacity: s.currentItemOpacity,
          currentItemRoughness: s.currentItemRoughness,
        },
      };
    }
    const highlight = presentTool === 'highlighter';
    const raf = requestAnimationFrame(() => {
      api.updateScene({
        appState: {
          currentItemStrokeColor: highlight ? '#ffd43b' : ink,
          currentItemBackgroundColor: 'transparent',
          currentItemStrokeWidth: highlight ? 4 : 2,
          currentItemOpacity: highlight ? 45 : 100,
          currentItemRoughness: 0,
          selectedElementIds: {},
        },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      api.setActiveTool({ type: exTool, locked: true });
    });
    return () => cancelAnimationFrame(raf);
  }, [api, drawing, presentTool, ink]);

  /** Whether the scene differs from the board before the presenter drew (new strokes, or erased content). */
  const drawingsLeft = useCallback((all: readonly ExcalidrawElement[]) => {
    const snap = drawSnapshot.current;
    if (!snap) return false;
    const before = new Map(snap.elements.map(e => [e.id, e]));
    return all.some(e => {
      const o = before.get(e.id);
      return o ? o.version !== e.version && o.isDeleted !== e.isDeleted : !e.isDeleted;
    });
  }, []);

  // Undo / Clear (drawing bar, right-click menu) are available while something is drawn.
  useEffect(() => {
    if (!api || !presenting) return;
    return api.onChange(elements => {
      if (drawSnapshot.current && hashElementsVersion(elements) !== drawSnapshot.current.hash) setHasDrawings(drawingsLeft(elements));
    });
  }, [api, presenting, drawingsLeft]);

  /** Removes the last thing drawn; with only erasures left, puts the board back. */
  const undoDrawing = useCallback(() => {
    const snap = drawSnapshot.current;
    if (!api || !snap) return;
    const before = new Set(snap.elements.map(e => e.id));
    const all = api.getSceneElementsIncludingDeleted();
    const added = all.filter(e => !e.isDeleted && !before.has(e.id));
    if (!added.length) {
      restoreDrawings(true);
      return;
    }
    const last = added.reduce((a, b) => (b.updated > a.updated ? b : a));
    // A shape and its text label go together.
    const container = (e: ExcalidrawElement) => ('containerId' in e ? e.containerId : null);
    const gone = new Set([last.id, ...added.filter(e => container(e) === last.id || container(last) === e.id).map(e => e.id)]);
    api.updateScene({
      elements: all.map(e =>
        gone.has(e.id)
          ? ({ ...e, isDeleted: true, version: e.version + 1, versionNonce: Math.floor(Math.random() * 2 ** 31), updated: Date.now() } as ExcalidrawElement)
          : e,
      ),
      captureUpdate: CaptureUpdateAction.NEVER,
    });
  }, [api, restoreDrawings]);

  /** Zoom by `factor` around a point of the canvas (screen px), or back to 100%. */
  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      if (!api) return;
      const s = api.getAppState();
      const z = s.zoom.value;
      const next = Math.min(30, Math.max(0.1, z * factor));
      const cx = clientX !== undefined ? clientX - s.offsetLeft : s.width / 2;
      const cy = clientY !== undefined ? clientY - s.offsetTop : s.height / 2;
      api.updateScene({
        appState: {
          zoom: { value: next as AppState['zoom']['value'] },
          scrollX: s.scrollX + cx / next - cx / z,
          scrollY: s.scrollY + cy / next - cy / z,
        },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    },
    [api],
  );

  /** Scroll over the laser: pan like Excalidraw (Shift = sideways), pinch or ⌘/Ctrl + scroll zooms. */
  const wheelPan = useCallback(
    (e: WheelEvent) => {
      if (!api) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        zoomAt(Math.min(1.25, Math.max(0.8, Math.exp(-e.deltaY * 0.01))), e.clientX, e.clientY);
        return;
      }
      const s = api.getAppState();
      const z = s.zoom.value;
      let dx = e.deltaX;
      let dy = e.deltaY;
      if (e.shiftKey && !dx) {
        dx = dy;
        dy = 0;
      }
      api.updateScene({
        appState: { scrollX: s.scrollX - dx / z, scrollY: s.scrollY - dy / z },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
    },
    [api, zoomAt],
  );

  const runPresentAction = (a: PresentAction) => {
    if (!api) return;
    const target = slides[slideIdx] ?? api.getSceneElements();
    if (a === 'zoomIn') zoomAt(1.25);
    else if (a === 'zoomOut') zoomAt(0.8);
    else if (a === 'zoom100') {
      api.updateScene({ appState: { zoom: { value: 1 as AppState['zoom']['value'] } }, captureUpdate: CaptureUpdateAction.NEVER });
      api.scrollToContent(target, { fitToViewport: false, animate: true, duration: 300 });
    } else if (a === 'fit') api.scrollToContent(target, { fitToViewport: true, viewportZoomFactor: 0.92, animate: true, duration: 300 });
    else if (a === 'undo') undoDrawing();
    else if (a === 'clear') restoreDrawings(true);
    else if (a === 'lock') setViewLocked(v => !v);
    else if (a === 'exit') {
      setPresentMenu(false);
      exitPresentation();
    }
  };

  // Right-click (two-finger click on a trackpad) opens or closes the presenter tools rail (right edge).
  useEffect(() => {
    const area = canvasAreaRef.current;
    if (!presenting || !area) return;
    const inMenu = (t: EventTarget | null) => t instanceof Element && !!t.closest('[data-present-menu]');
    const onMenu = (e: MouseEvent) => {
      e.preventDefault();
      if (inMenu(e.target)) return;
      e.stopPropagation(); // Excalidraw's own context menu stays closed
      setPresentMenu(open => !open);
    };
    // A secondary-button press must not start a pan, a selection or a stroke.
    const onDown = (e: PointerEvent) => {
      if (e.button === 2 && !inMenu(e.target)) e.stopPropagation();
    };
    area.addEventListener('contextmenu', onMenu, true);
    area.addEventListener('pointerdown', onDown, true);
    return () => {
      area.removeEventListener('contextmenu', onMenu, true);
      area.removeEventListener('pointerdown', onDown, true);
    };
  }, [presenting]);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      // Typing a text annotation: keys belong to the text box (Esc finishes it).
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
      if (e.key === 'Escape' && presentTool !== 'pointer') {
        e.preventDefault();
        e.stopPropagation();
        setPresentTool('pointer');
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && drawSnapshot.current) {
        e.preventDefault();
        e.stopPropagation();
        undoDrawing();
        return;
      }
      if (!e.metaKey && !e.ctrlKey && (e.key === 'c' || e.key === 'C') && drawSnapshot.current) {
        e.preventDefault();
        e.stopPropagation();
        restoreDrawings(true);
        return;
      }
      const keys: Record<string, () => void> = {
        ArrowRight: () => step(1),
        PageDown: () => step(1),
        ' ': () => step(1),
        ArrowLeft: () => step(-1),
        PageUp: () => step(-1),
        Escape: exitPresentation,
        l: toggleLaser,
        L: toggleLaser,
      };
      // Locked view: no keyboard zoom (Ctrl/⌘ + = - 0, Shift+1/2) either.
      const zoomKey =
        ((e.ctrlKey || e.metaKey) && ['=', '+', '-', '_', '0'].includes(e.key)) ||
        (e.shiftKey && ['!', '@', '1', '2'].includes(e.key));
      if (viewLocked && zoomKey) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      const action = keys[e.key];
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();
      action();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [presenting, step, toggleLaser, exitPresentation, viewLocked, presentTool, undoDrawing, restoreDrawings]);

  // Locked view: stop pointer, wheel, touch and pinch events before Excalidraw sees them
  // (capture phase on our wrapper). Our own controls and the laser pointer still work.
  useEffect(() => {
    const area = canvasAreaRef.current;
    if (!presenting || !viewLocked || !area) return;
    const isControl = (t: EventTarget | null) =>
      t instanceof Element &&
      !!t.closest('[data-present-control], [data-present-toggle], [data-present-menu], [data-laser-overlay], [data-present-overlay]');
    const block = (e: Event) => {
      if (isControl(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    // With a drawing tool on, presses draw; only wheel and pinch (pan/zoom) stay blocked.
    const types = drawing
      ? ['wheel', 'gesturestart', 'gesturechange']
      : ['wheel', 'pointerdown', 'touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick'];
    types.forEach(t => area.addEventListener(t, block, { capture: true, passive: false }));
    return () => types.forEach(t => area.removeEventListener(t, block, { capture: true }));
  }, [presenting, viewLocked, drawing]);

  // Keep the current slide in place when the canvas changes size during a presentation:
  // the window, and the header hiding as the presentation starts (the first slide is
  // shown before that, on a smaller canvas). Same rules as moving to it (fit or 100%).
  useEffect(() => {
    const area = canvasAreaRef.current;
    if (!presenting || !area) return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => goToSlide(slideIdx));
    });
    ro.observe(area);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [presenting, goToSlide, slideIdx]);

  /* -------------------------------- UI -------------------------------- */

  const commitTitle = () => {
    const t = title.trim();
    if (t && t !== project.title) onTitleChange(t);
    else setTitle(project.title);
  };

  const pill = isDarkMode
    ? 'bg-night-3 border-night-line text-zinc-100 hover:bg-night-line'
    : 'bg-cream border-sand-line text-ink hover:bg-sand';

  const headerMuted = isDarkMode
    ? 'text-zinc-400 hover:bg-night-3 hover:text-zinc-100'
    : 'text-ink-soft hover:bg-cream hover:text-ink';

  /** AI Diagram, AI Pen and Present: in the header, or over the canvas in focus mode (no header). */
  const actionButtons = (
    <>
      <button onClick={() => setAiOpen(true)} title="Generate a diagram with AI"
        className="h-9 px-3 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 text-white bg-brand-500 hover:bg-brand-600 shadow-sm transition-colors">
        <Sparkles className="w-4 h-4" />
        <span className="hidden sm:inline whitespace-nowrap">AI Diagram</span>
      </button>
      <button onClick={() => setTemplatesOpen(true)} title="Templates Library: add a ready-made board"
        className={`h-9 px-3 rounded-lg border text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${pill}`}>
        <LayoutTemplate className="w-4 h-4" />
        <span className="hidden lg:inline">Templates</span>
      </button>
      <button onClick={() => setPenDrawing(v => !v)} aria-pressed={penDrawing}
        title="AI Pen: drag a box where AI should write (or select something and click ✨ AI Pen)"
        className={`h-9 px-3 rounded-lg border text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${
          penDrawing ? 'bg-brand-500 border-brand-500 text-white' : pill
        }`}>
        <PenLine className="w-4 h-4" />
        <span className="hidden lg:inline whitespace-nowrap">AI Pen</span>
      </button>
      {embedded ? (
        <button onClick={() => { flushSave(); embedded.onDone(); }} title="Put the drawing into the document"
          className="h-9 px-4 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 text-white bg-ink hover:bg-ink/85 dark:bg-white dark:text-ink dark:hover:bg-white/85 shadow-sm transition-colors">
          <Check className="w-4 h-4" />
          Done
        </button>
      ) : (
        <button onClick={startPresentation} title="Present (frames become slides)"
          className={`h-9 px-3 rounded-lg border text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${pill}`}>
          <Play className="w-4 h-4" />
          <span className="hidden lg:inline">Present</span>
        </button>
      )}
    </>
  );

  const renderTopRightUI = () => {
    if (presenting || !focusMode) return null;
    return (
      <div className="flex items-center gap-2">
        <button onClick={onToggleFocus} title="Exit focus mode" aria-label="Exit focus mode"
          className={`h-9 w-9 rounded-lg border flex items-center justify-center shadow-sm ${pill}`}>
          <Minimize2 className="w-4 h-4" />
        </button>
        {actionButtons}
      </div>
    );
  };

  const showHeader = !presenting && !focusMode;

  return (
    <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
      {showHeader && (
        <header className={`h-14 shrink-0 flex items-center gap-2 px-3 sm:px-4 border-b ${
          isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
        }`}>
          {/* Breadcrumb: My whiteboards › board title (editable) */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 min-w-0">
            {embedded ? (
              <button onClick={() => { flushSave(); embedded.onDone(); }} title="Back to the document" aria-label="Back to the document"
                className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center transition-colors ${headerMuted}`}>
                <ArrowLeft className="w-[18px] h-[18px]" />
              </button>
            ) : (
            <>
            <button onClick={onToggleSidebar} aria-pressed={sidebarOpen}
              title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar (switch boards)'}
              aria-label={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
              className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center transition-colors ${headerMuted}`}>
              {sidebarOpen ? <PanelLeftClose className="w-[18px] h-[18px]" /> : <PanelLeftOpen className="w-[18px] h-[18px]" />}
            </button>
            <button onClick={() => { flushSave(); onBack(); }} title="My whiteboards" aria-label="Back to My whiteboards"
              className={`w-9 h-9 shrink-0 rounded-lg flex items-center justify-center transition-colors ${headerMuted}`}>
              <FolderKanban className="w-[18px] h-[18px]" />
            </button>
            <ChevronRight className={`w-4 h-4 shrink-0 ${isDarkMode ? 'text-zinc-600' : 'text-ink-soft/60'}`} />
            </>
            )}
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={e => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') { setTitle(project.title); (e.target as HTMLInputElement).blur(); }
              }}
              aria-label="Board title"
              className={`min-w-0 w-40 sm:w-72 bg-transparent px-2 py-1.5 rounded-lg text-[15px] font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                isDarkMode ? 'hover:bg-night-3' : 'hover:bg-cream'
              }`}
            />
            <span className={`hidden md:inline text-[12px] whitespace-nowrap ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
              {saveState === 'saving' ? 'Saving…' : 'Saved'}
            </span>
          </nav>
          <div className="flex-1" />
          <div className="flex items-center gap-2">
            {!embedded && (
            <button onClick={onToggleFocus} title="Focus mode (hide the sidebar and this bar)" aria-label="Focus mode"
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${pill}`}>
              <Maximize2 className="w-4 h-4" />
            </button>
            )}
            {actionButtons}
          </div>
        </header>
      )}

      <div
        ref={canvasAreaRef}
        className={`digidraw-editor flex-1 min-h-0 relative ${presenting && !controlsShown ? 'ad-controls-hidden' : ''} ${drawing ? 'ad-present-drawing' : ''}`}
      >
        <input
          ref={openFileRef}
          type="file"
          accept={BOARD_ACCEPT}
          className="hidden"
          onChange={e => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void openBoardFile(f);
          }}
        />
        <Excalidraw
          excalidrawAPI={setApi}
          initialData={initialData}
          onChange={handleChange}
          libraryReturnUrl={typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined}
          theme={isDarkMode ? 'dark' : 'light'}
          name={project.title}
          viewModeEnabled={presenting && !drawing}
          zenModeEnabled={presenting}
          aiEnabled={false}
          renderTopRightUI={renderTopRightUI}
          UIOptions={{ canvasActions: { toggleTheme: false } }}
        >
          <MainMenu>
            <MainMenu.Item icon={<ArrowLeft />} onSelect={() => { flushSave(); if (embedded) embedded.onDone(); else onBack(); }}>
              {embedded ? 'Back to the document' : 'Back to boards'}
            </MainMenu.Item>
            <MainMenu.Item icon={<Sparkles />} onSelect={() => setAiOpen(true)}>
              Generate with AI
            </MainMenu.Item>
            <MainMenu.Item icon={<LayoutTemplate />} onSelect={() => setTemplatesOpen(true)}>
              Templates Library
            </MainMenu.Item>
            <MainMenu.Item icon={<PenLine />} onSelect={() => setPenDrawing(true)}>
              AI Pen
            </MainMenu.Item>
            {!embedded && (
              <MainMenu.Item icon={<Play />} onSelect={startPresentation}>
                Present
              </MainMenu.Item>
            )}
            {!embedded && (
              <MainMenu.Item icon={focusMode ? <Minimize2 /> : <Maximize2 />} onSelect={onToggleFocus}>
                {focusMode ? 'Exit focus mode' : 'Focus mode'}
              </MainMenu.Item>
            )}
            <MainMenu.Separator />
            <MainMenu.Item icon={<FolderOpen />} shortcut="⌘O" onSelect={() => openFileRef.current?.click()}>
              Open a board file…
            </MainMenu.Item>
            <MainMenu.Item icon={<Download />} shortcut="⌘S" onSelect={saveBoardFile}>
              Save to file (.digidraw)
            </MainMenu.Item>
            <MainMenu.DefaultItems.SaveAsImage />
            <MainMenu.DefaultItems.SearchMenu />
            <MainMenu.DefaultItems.CommandPalette />
            <MainMenu.DefaultItems.Help />
            <MainMenu.DefaultItems.ClearCanvas />
            <MainMenu.Separator />
            <MainMenu.Item icon={isDarkMode ? <Sun /> : <Moon />} onSelect={onToggleDarkMode}>
              {isDarkMode ? 'Light mode' : 'Dark mode'}
            </MainMenu.Item>
            <MainMenu.DefaultItems.ChangeCanvasBackground />
          </MainMenu>

          {/* No arrow hints pointing at the menu, toolbar and help (the owner doesn't want them). */}
          <WelcomeScreen>
            <WelcomeScreen.Center>
              <WelcomeScreen.Center.Logo>
                <span className="font-extrabold tracking-tight text-3xl">{appName}</span>
              </WelcomeScreen.Center.Logo>
              <WelcomeScreen.Center.Heading>
                Sketch, think, design and create. Or describe it and let AI draw it.
                <br />
                Shape library has servers, databases, queues and more.
              </WelcomeScreen.Center.Heading>
              <WelcomeScreen.Center.Menu>
                <WelcomeScreen.Center.MenuItem icon={<Sparkles />} onSelect={() => setAiOpen(true)}>
                  Generate with AI
                </WelcomeScreen.Center.MenuItem>
                <WelcomeScreen.Center.MenuItem icon={<FolderOpen />} shortcut="⌘O" onSelect={() => openFileRef.current?.click()}>
                  Open a board file
                </WelcomeScreen.Center.MenuItem>
                <WelcomeScreen.Center.MenuItemHelp />
              </WelcomeScreen.Center.Menu>
            </WelcomeScreen.Center>
          </WelcomeScreen>

          <DefaultSidebar
            // DigiDraw's grouped library replaces the engine's flat one: anything that
            // opens the built-in "library" tab (Library button, "Add to library") lands here.
            onStateChange={state => {
              if (api && state?.tab === 'library') openLibraryTab(api);
            }}
          >
            <DefaultSidebar.TabTriggers>
              <Sidebar.TabTrigger tab={LIBRARY_TAB} title="My library">
                <LibraryIcon className="w-4 h-4" />
              </Sidebar.TabTrigger>
              <Sidebar.TabTrigger tab="recommended" title="Get more shape libraries">
                <Sparkles className="w-4 h-4" />
              </Sidebar.TabTrigger>
            </DefaultSidebar.TabTriggers>
            <Sidebar.Tab tab={LIBRARY_TAB}>
              <ArchLibrary api={api} isDarkMode={isDarkMode} />
            </Sidebar.Tab>
            <Sidebar.Tab tab="recommended">
              <LibraryRecommendations api={api} isDarkMode={isDarkMode} />
            </Sidebar.Tab>
          </DefaultSidebar>
        </Excalidraw>

        <AiPen
          api={api}
          isDarkMode={isDarkMode}
          disabled={presenting}
          drawing={penDrawing && !presenting}
          onDrawingChange={setPenDrawing}
          boardTitle={title}
          onVisualize={setVisualizeText}
          onWalkthrough={makeWalkthroughFrom}
          onPromptChange={setPenPromptOpen}
        />

        <TextFormatBar api={api} isDarkMode={isDarkMode} disabled={presenting || penPromptOpen} />

        <ToolbarDragHandle containerRef={canvasAreaRef} isDarkMode={isDarkMode} disabled={presenting} />

        {presenting && slideShow && api && slides[slideIdx] && <SlideMask api={api} frameId={slides[slideIdx].id} />}
        {presenting && laserOn && <LaserOverlay onWheel={wheelPan} />}
        {presenting && presentTool === 'spotlight' && <SpotlightOverlay />}
        {presenting && (drawing || hasDrawings) && (
          <div
            data-present-toggle
            className="absolute top-4 left-1/2 -translate-x-1/2 z-[61] flex items-center gap-0.5 p-1 rounded-full bg-night-2/90 text-zinc-100 border border-night-line shadow-2xl backdrop-blur opacity-75 hover:opacity-100 transition-opacity"
          >
            {drawing && (
              <>
                <span className="w-3.5 h-3.5 rounded-full ml-2 mr-1 border border-night-line" style={{ background: presentTool === 'highlighter' ? '#ffd43b' : ink }} />
                <span className="pr-2 text-[11px] font-semibold capitalize">{presentTool === 'highlighter' ? 'Highlight' : presentTool}</span>
                <div className="w-px h-4 bg-night-line mx-0.5" />
              </>
            )}
            <button onClick={undoDrawing} disabled={!hasDrawings} title="Undo last drawing (⌘Z)"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold hover:bg-night-3 disabled:opacity-30 disabled:hover:bg-transparent">
              <Undo2 className="w-3.5 h-3.5" /> Undo
            </button>
            <button onClick={() => restoreDrawings(true)} disabled={!hasDrawings} title="Clear all drawings (C)"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold hover:bg-red-600 disabled:opacity-30 disabled:hover:bg-transparent">
              <Trash2 className="w-3.5 h-3.5" /> Clear
            </button>
            {drawing && (
              <button onClick={() => setPresentTool('pointer')} title="Stop drawing (Esc)"
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold bg-brand-600 hover:bg-brand-700 text-white">
                <Check className="w-3.5 h-3.5" /> Done
              </button>
            )}
          </div>
        )}
        {presenting && presentMenu && (
          <PresentToolsMenu
            tool={presentTool}
            isDarkMode={isDarkMode}
            ink={ink}
            viewLocked={viewLocked}
            hasDrawings={hasDrawings}
            onTool={t => {
              setPresentTool(t);
              setPresentMenu(false);
            }}
            onInk={c => {
              setInk(c);
              if (!isDrawTool(presentTool) || presentTool === 'highlighter' || presentTool === 'eraser') setPresentTool('pen');
              setPresentMenu(false);
            }}
            onAction={runPresentAction}
            onClose={() => setPresentMenu(false)}
          />
        )}
        {presenting && (
          <div data-present-control className="absolute bottom-5 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-1 px-2 py-1.5 rounded-full bg-night-2/95 text-zinc-100 border border-night-line shadow-2xl backdrop-blur">
            <button onClick={() => step(-1)} disabled={slideIdx === 0 || !slides.length}
              className="p-2 rounded-full hover:bg-night-3 disabled:opacity-30" title="Previous (←)">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs font-semibold tabular-nums min-w-[92px] text-center">
              {slides.length ? `Slide ${slideIdx + 1} / ${slides.length}` : 'Whole board'}
            </span>
            <button onClick={() => step(1)} disabled={!slides.length || slideIdx === slides.length - 1}
              className="p-2 rounded-full hover:bg-night-3 disabled:opacity-30" title="Next (→ / Space)">
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="w-px h-5 bg-night-line mx-1" />
            <button
              onClick={() => setViewLocked(v => !v)}
              title={viewLocked ? 'View locked: drawing or scrolling won\'t move the slide (click to unlock)' : 'View unlocked: drag and scroll move the slide (click to lock)'}
              aria-pressed={viewLocked}
              className={`p-2 rounded-full ${viewLocked ? 'text-brand-400 hover:bg-night-3' : 'bg-brand-600 text-white'}`}>
              {viewLocked ? <Lock className="w-4 h-4" /> : <LockOpen className="w-4 h-4" />}
            </button>
            <button onClick={toggleLaser} title="Laser pointer (L)"
              className={`p-2 rounded-full ${laserOn ? 'bg-red-600 text-white' : 'hover:bg-night-3'}`}>
              <Zap className="w-4 h-4" />
            </button>
            <button onClick={exitPresentation} title="Exit (Esc)"
              className="ml-1 flex items-center gap-1 px-3 py-1.5 rounded-full bg-night-3 hover:bg-red-600 text-xs font-semibold">
              <X className="w-3.5 h-3.5" />
              Exit
            </button>
          </div>
        )}
        {presenting && (
          <button
            data-present-toggle
            onClick={() => setControlsShown(v => !v)}
            title={controlsShown ? 'Hide controls' : 'Show controls'}
            aria-label={controlsShown ? 'Hide presentation controls' : 'Show presentation controls'}
            aria-pressed={controlsShown}
            className={`absolute bottom-5 right-5 z-[61] w-11 h-11 rounded-full flex items-center justify-center border shadow-2xl backdrop-blur transition-all ${
              controlsShown
                ? 'bg-brand-600 border-brand-500 text-white hover:bg-brand-700'
                : 'bg-night-2/80 border-night-line text-zinc-300 opacity-60 hover:opacity-100 hover:text-white'
            }`}
          >
            {controlsShown ? <EyeOff className="w-[18px] h-[18px]" /> : <SlidersHorizontal className="w-[18px] h-[18px]" />}
          </button>
        )}
        {presenting && (
          <button
            data-present-toggle
            onClick={toggleLaser}
            title={laserOn ? 'Laser pointer on (L to turn off)' : 'Laser pointer (L)'}
            aria-label="Laser pointer"
            aria-pressed={laserOn}
            className={`absolute bottom-5 right-[76px] z-[61] w-11 h-11 rounded-full flex items-center justify-center border shadow-2xl backdrop-blur transition-all ${
              laserOn
                ? 'bg-red-600 border-red-500 text-white hover:bg-red-700'
                : 'bg-night-2/80 border-night-line text-zinc-300 opacity-60 hover:opacity-100 hover:text-white'
            }`}
          >
            <Zap className="w-[18px] h-[18px]" />
          </button>
        )}
        {presenting && slides.length > 0 && (
          <button
            data-present-toggle
            onClick={toggleSlideShow}
            title={
              slideShow
                ? 'Slide show on: one slide at a time, changed in place. Click to glide across the board instead'
                : 'Slide show off: the view glides across the board. Click to show one slide at a time'
            }
            aria-label="Slide show"
            aria-pressed={slideShow}
            className={`absolute bottom-5 right-[132px] z-[61] w-11 h-11 rounded-full flex items-center justify-center border shadow-2xl backdrop-blur transition-all ${
              slideShow
                ? 'bg-brand-600 border-brand-500 text-white hover:bg-brand-700'
                : 'bg-night-2/80 border-night-line text-zinc-300 opacity-60 hover:opacity-100 hover:text-white'
            }`}
          >
            <Presentation className="w-[18px] h-[18px]" />
          </button>
        )}
        {presenting && !slides.length && (
          <div data-present-control className="absolute top-5 left-1/2 -translate-x-1/2 z-[60] px-3 py-1.5 rounded-full bg-night-2/90 text-zinc-300 text-[11px] border border-night-line">
            Tip: draw frames (press F) around sections to turn them into slides.
          </div>
        )}
      </div>

      <TemplateDialog
        isOpen={templatesOpen}
        isDarkMode={isDarkMode}
        onClose={() => setTemplatesOpen(false)}
        onInsert={t => insertElements(templateElements(t))}
      />

      <VisualizePanel
        isOpen={visualizeText !== null}
        text={visualizeText ?? ''}
        onClose={() => setVisualizeText(null)}
        onInsert={elements => insertElements(elements)}
        isDarkMode={isDarkMode}
      />

      <AiDiagramModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        onInsert={insertElements}
        onVisualize={t => setVisualizeText(t)}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}
