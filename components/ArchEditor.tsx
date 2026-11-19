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
} from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
// Must come after Excalidraw's stylesheet so the ArchDraw skin wins.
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
  Play,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import type { SavedAppState, WhiteboardProject } from '@/types/whiteboard';
import type { DiagramSpec } from '@/lib/diagramSpec';
import { loadFiles, saveFiles } from '@/lib/storage';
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
import LaserOverlay from '@/components/LaserOverlay';

import ToolbarDragHandle from '@/components/ToolbarDragHandle';
import BrandMark from '@/components/BrandMark';
import { realignNidRows } from '@/lib/nidStyle';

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
  onToggleDarkMode: () => void;
  onSave: (projectId: string, payload: SavePayload) => void;
  onTitleChange: (title: string) => void;
  onBack: () => void;
  onStartPresentation: () => void;
  onExitPresentation: () => void;
}

const SAVE_DELAY_MS = 400;

const slideNumber = (el: ExcalidrawElement) => {
  const name = 'name' in el && typeof el.name === 'string' ? el.name : '';
  const m = name.match(/^\s*(\d+)/);
  return m ? Number(m[1]) : null;
};

/**
 * Slide order: when every frame name starts with a number ("1 - مقدمة"), follow
 * the numbers, so right-to-left boards present correctly. Otherwise read like a
 * page: top-to-bottom rows, left-to-right within a row.
 */
function orderSlides(elements: readonly ExcalidrawElement[]): ExcalidrawElement[] {
  const frames = elements.filter(el => !el.isDeleted && (el.type === 'frame' || el.type === 'magicframe'));
  if (frames.length && frames.every(f => slideNumber(f) !== null)) {
    return [...frames].sort((a, b) => slideNumber(a)! - slideNumber(b)!);
  }
  return [...frames].sort((a, b) => (Math.abs(a.y - b.y) > 120 ? a.y - b.y : a.x - b.x));
}

export default function ArchEditor({
  project,
  isDarkMode,
  presenting,
  focusMode,
  onToggleFocus,
  onToggleDarkMode,
  onSave,
  onTitleChange,
  onBack,
  onStartPresentation,
  onExitPresentation,
}: ArchEditorProps) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [title, setTitle] = useState(project.title);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');

  // Presentation state
  const [slides, setSlides] = useState<ExcalidrawElement[]>([]);
  const [slideIdx, setSlideIdx] = useState(0);
  const [laserOn, setLaserOn] = useState(false);
  const savedFrameRendering = useRef<AppState['frameRendering'] | null>(null);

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
        ...(hasView
          ? { scrollX: a.scrollX, scrollY: a.scrollY, zoom: { value: (a.zoom ?? 1) as AppState['zoom']['value'] } }
          : {}),
      },
    };
  });

  const flushSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const fn = pendingSave.current;
    pendingSave.current = null;
    fn?.();
  }, []);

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

  const insertElements = useCallback(
    (created: ExcalidrawElement[], files?: BinaryFileData[]) => {
      if (!api || !created.length) return;
      // Pictures first, so the image elements find their data when drawn (saved to IndexedDB by onChange).
      if (files?.length) api.addFiles(files);
      const existing = api.getSceneElements();
      let placed = created;
      if (existing.length) {
        // Place the new content to the right of the board, vertically centred on it.
        const [, minY, maxX, maxY] = getCommonBounds(existing);
        const [cMinX, cMinY, , cMaxY] = getCommonBounds(created);
        const dx = maxX + 200 - cMinX;
        const dy = (minY + maxY) / 2 - (cMinY + cMaxY) / 2;
        placed = created.map(el => ({ ...el, x: el.x + dx, y: el.y + dy }) as ExcalidrawElement);
      }
      api.updateScene({
        elements: [...api.getSceneElementsIncludingDeleted(), ...placed],
        captureUpdate: CaptureUpdateAction.IMMEDIATELY, // undoable
      });
      api.scrollToContent(placed, { fitToViewport: true, viewportZoomFactor: 0.8, animate: true });
    },
    [api],
  );

  /* ---------------------------- Presentation --------------------------- */

  const goToSlide = useCallback(
    (idx: number, list = slides) => {
      if (!api) return;
      const target = list[idx];
      const all = api.getSceneElements();
      if (!target && !all.length) return;
      api.scrollToContent(target ?? all, { fitToViewport: true, viewportZoomFactor: 0.92, animate: true, duration: 400 });
    },
    [api, slides],
  );

  useEffect(() => {
    if (!api) return;
    if (presenting) {
      const list = orderSlides(api.getSceneElements());
      const fr = api.getAppState().frameRendering;
      savedFrameRendering.current = fr;
      api.updateScene({
        appState: { frameRendering: { ...fr, name: false, outline: false } },
        captureUpdate: CaptureUpdateAction.NEVER,
      });
      // Wait a frame so view mode has applied before fitting.
      requestAnimationFrame(() => goToSlide(0, list));
    } else if (savedFrameRendering.current) {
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
  /* While presenting, the view is locked by default: mouse drags, wheel and pinch
   * don't pan or zoom, so drawing over the slides with an external screen
   * annotation tool doesn't move them. Slides change with the keys and buttons. */
  const [viewLocked, setViewLocked] = useState(true);

  const startPresentation = useCallback(() => {
    flushSave();
    setControlsShown(false);
    presentingRef.current = true;
    setSlides(api ? orderSlides(api.getSceneElements()) : []);
    setSlideIdx(0);
    setLaserOn(false);
    setViewLocked(true);
    onStartPresentation();
  }, [api, flushSave, onStartPresentation]);

  const exitPresentation = useCallback(() => {
    setLaserOn(false);
    onExitPresentation();
  }, [onExitPresentation]);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!slides.length) return;
      const next = Math.min(slides.length - 1, Math.max(0, slideIdx + dir));
      setSlideIdx(next);
      goToSlide(next);
    },
    [slides, slideIdx, goToSlide],
  );

  // Our own laser (LaserOverlay): Excalidraw's laser pans the view in view mode.
  const toggleLaser = useCallback(() => setLaserOn(v => !v), []);

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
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
  }, [presenting, step, toggleLaser, exitPresentation, viewLocked]);

  // Locked view: stop pointer, wheel, touch and pinch events before Excalidraw sees them
  // (capture phase on our wrapper). Our own controls and the laser pointer still work.
  useEffect(() => {
    const area = canvasAreaRef.current;
    if (!presenting || !viewLocked || !area) return;
    const isControl = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest('[data-present-control], [data-present-toggle], [data-laser-overlay]');
    const block = (e: Event) => {
      if (isControl(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
    };
    const types = ['wheel', 'pointerdown', 'touchstart', 'touchmove', 'gesturestart', 'gesturechange', 'dblclick', 'contextmenu'];
    types.forEach(t => area.addEventListener(t, block, { capture: true, passive: false }));
    return () => types.forEach(t => area.removeEventListener(t, block, { capture: true }));
  }, [presenting, viewLocked]);

  // Keep the current slide fitted when the window changes size during a presentation.
  useEffect(() => {
    if (!presenting) return;
    let raf = 0;
    const refit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const target = slides[slideIdx];
        const all = api?.getSceneElements() ?? [];
        if (api && (target || all.length)) {
          api.scrollToContent(target ?? all, { fitToViewport: true, viewportZoomFactor: 0.92, animate: false });
        }
      });
    };
    window.addEventListener('resize', refit);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', refit);
    };
  }, [presenting, api, slides, slideIdx]);

  /* -------------------------------- UI -------------------------------- */

  const commitTitle = () => {
    const t = title.trim();
    if (t && t !== project.title) onTitleChange(t);
    else setTitle(project.title);
  };

  const pill = isDarkMode
    ? 'bg-night-2 border-night-line text-zinc-100 hover:bg-night-3'
    : 'bg-paper border-sand-line text-ink hover:bg-cream';

  const headerMuted = isDarkMode
    ? 'text-zinc-400 hover:bg-night-3'
    : 'text-ink-soft hover:bg-cream';

  const renderTopRightUI = () => {
    if (presenting) return null;
    return (
      <div className="flex items-center gap-2">
        {focusMode && (
          <button onClick={onToggleFocus} title="Exit focus mode"
            className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shadow-sm ${pill}`}>
            <Minimize2 className="w-4 h-4" />
          </button>
        )}
        <button onClick={() => setAiOpen(true)} title="Generate a diagram with AI"
          className="h-9 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-white bg-gradient-to-r from-brand-600 to-brand-500 hover:from-brand-700 hover:to-brand-600 shadow-sm">
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">AI Diagram</span>
        </button>
        <button onClick={startPresentation} title="Present (frames become slides)"
          className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 shadow-sm ${pill}`}>
          <Play className="w-4 h-4" />
          <span className="hidden sm:inline">Present</span>
        </button>
      </div>
    );
  };

  const showHeader = !presenting && !focusMode;

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden">
      {showHeader && (
        <header className={`h-12 shrink-0 flex items-center gap-3 px-3 border-b ${
          isDarkMode ? 'bg-night-2 border-night-line text-zinc-100' : 'bg-paper border-sand-line text-ink'
        }`}>
          <button onClick={() => { flushSave(); onBack(); }} title="Back to boards"
            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold hover:text-inherit ${headerMuted}`}>
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Boards</span>
          </button>
          <div className={`w-px h-5 ${isDarkMode ? 'bg-night-line' : 'bg-sand-line'}`} />
          <div className="flex items-center gap-2 min-w-0">
            <BrandMark size={26} className="shrink-0" />
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={e => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') { setTitle(project.title); (e.target as HTMLInputElement).blur(); }
              }}
              aria-label="Board title"
              className="min-w-0 w-48 sm:w-72 bg-transparent px-2 py-1 rounded-md text-sm font-bold focus:outline-none focus:ring-2 focus:ring-brand-500 hover:bg-brand-500/10"
            />
            <span className={`hidden md:inline text-[11px] whitespace-nowrap ${isDarkMode ? 'text-zinc-400' : 'text-ink-soft'}`}>
              {saveState === 'saving' ? 'Saving…' : 'Saved locally'}
            </span>
          </div>
          <div className="flex-1" />
          <button onClick={onToggleDarkMode} title="Toggle dark mode"
            className={`p-2 rounded-lg hover:text-inherit ${headerMuted}`}>
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button onClick={onToggleFocus} title="Focus mode (hide the header bar)"
            className={`p-2 rounded-lg hover:text-inherit ${headerMuted}`}>
            <Maximize2 className="w-4 h-4" />
          </button>
        </header>
      )}

      <div
        ref={canvasAreaRef}
        className={`archdraw-editor flex-1 min-h-0 relative ${presenting && !controlsShown ? 'ad-controls-hidden' : ''}`}
      >
        <Excalidraw
          excalidrawAPI={setApi}
          initialData={initialData}
          onChange={handleChange}
          libraryReturnUrl={typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined}
          theme={isDarkMode ? 'dark' : 'light'}
          name={project.title}
          viewModeEnabled={presenting}
          zenModeEnabled={presenting}
          aiEnabled={false}
          renderTopRightUI={renderTopRightUI}
          UIOptions={{ canvasActions: { toggleTheme: false } }}
        >
          <MainMenu>
            <MainMenu.Item icon={<ArrowLeft />} onSelect={() => { flushSave(); onBack(); }}>
              Back to boards
            </MainMenu.Item>
            <MainMenu.Item icon={<Sparkles />} onSelect={() => setAiOpen(true)}>
              Generate with AI
            </MainMenu.Item>
            <MainMenu.Item icon={<Play />} onSelect={startPresentation}>
              Present
            </MainMenu.Item>
            <MainMenu.Item icon={focusMode ? <Minimize2 /> : <Maximize2 />} onSelect={onToggleFocus}>
              {focusMode ? 'Exit focus mode' : 'Focus mode'}
            </MainMenu.Item>
            <MainMenu.Separator />
            <MainMenu.DefaultItems.LoadScene />
            <MainMenu.DefaultItems.Export />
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

          <WelcomeScreen>
            <WelcomeScreen.Hints.MenuHint />
            <WelcomeScreen.Hints.ToolbarHint />
            <WelcomeScreen.Hints.HelpHint />
            <WelcomeScreen.Center>
              <WelcomeScreen.Center.Logo>
                <span className="font-extrabold tracking-tight text-3xl">ArchDraw Studio</span>
              </WelcomeScreen.Center.Logo>
              <WelcomeScreen.Center.Heading>
                Sketch your system, or describe it and let AI draw it.
                <br />
                Shape library has servers, databases, queues and more.
              </WelcomeScreen.Center.Heading>
              <WelcomeScreen.Center.Menu>
                <WelcomeScreen.Center.MenuItem icon={<Sparkles />} onSelect={() => setAiOpen(true)}>
                  Generate with AI
                </WelcomeScreen.Center.MenuItem>
                <WelcomeScreen.Center.MenuItemLoadScene />
                <WelcomeScreen.Center.MenuItemHelp />
              </WelcomeScreen.Center.Menu>
            </WelcomeScreen.Center>
          </WelcomeScreen>

          <DefaultSidebar
            // ArchDraw's grouped library replaces Excalidraw's flat one: anything that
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
              <LibraryRecommendations api={api} isDarkMode={isDarkMode} onBeforeBrowse={flushSave} />
            </Sidebar.Tab>
          </DefaultSidebar>
        </Excalidraw>

        <ToolbarDragHandle containerRef={canvasAreaRef} isDarkMode={isDarkMode} disabled={presenting} />

        {presenting && laserOn && <LaserOverlay />}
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
        {presenting && !slides.length && (
          <div data-present-control className="absolute top-5 left-1/2 -translate-x-1/2 z-[60] px-3 py-1.5 rounded-full bg-night-2/90 text-zinc-300 text-[11px] border border-night-line">
            Tip: draw frames (press F) around sections to turn them into slides.
          </div>
        )}
      </div>

      <AiDiagramModal
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        onInsert={insertElements}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}
