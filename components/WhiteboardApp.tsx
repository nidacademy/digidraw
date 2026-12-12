'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
// Adds the extra board fonts to Excalidraw; must run before it first renders.
import '@/lib/boardFonts';
import {
  getStoredProjects,
  saveStoredProjects,
  getStoredCurrentBoardId,
  saveStoredCurrentBoardId,
  getStoredCurrentScreen,
  saveStoredCurrentScreen,
  newProjectId,
  projectFromTemplate,
  saveFiles,
} from '@/lib/storage';
import type { BoardTemplate } from '@/lib/templates';
import { hasPendingLibraryImport } from '@/lib/libraryPacks';
import type { WhiteboardProject } from '@/types/whiteboard';
import Sidebar, { SCREENS, ScreenType } from '@/components/Sidebar';
import MyWhiteboardsScreen from '@/components/screens/MyWhiteboardsScreen';
import TemplatesScreen from '@/components/screens/TemplatesScreen';
import SettingsScreen from '@/components/screens/SettingsScreen';
import DocumentsScreen from '@/components/screens/DocumentsScreen';
import { getCurrentDocId, setCurrentDocId } from '@/lib/documents';
import { placeBeside, type BoardContent } from '@/lib/documentToBoard';
import ArchEditor, { SavePayload } from '@/components/ArchEditor';
import DesktopTitleBar, { hasDesktopTitleBar } from '@/components/DesktopTitleBar';
import WelcomeScreen, { WELCOME_SEEN_KEY } from '@/components/WelcomeScreen';
import { AlertTriangle } from 'lucide-react';
import { applyAppearance, useAppearance } from '@/lib/appearance';
import { useMcpBridge } from '@/lib/mcp/useMcpBridge';

const DARK_MODE_KEY = 'skairo_dark_mode_v1';
const FOCUS_MODE_KEY = 'skairo_focus_mode_v1';
const SIDEBAR_COLLAPSED_KEY = 'skairo_sidebar_collapsed_v1';

function readBool(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === 'true';
  } catch {
    return fallback;
  }
}
function writeBool(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* ignore */
  }
}

export default function WhiteboardApp() {
  // Settings → Customization: accent colour, font and tab title.
  const appearance = useAppearance();
  useEffect(() => applyAppearance(appearance), [appearance]);
  const [projects, setProjects] = useState<WhiteboardProject[]>(getStoredProjects);
  const [currentBoardId, setCurrentBoardId] = useState<string>(getStoredCurrentBoardId);
  const [currentScreen, setCurrentScreen] = useState<ScreenType>(() => {
    // Returning from libraries.excalidraw.com with a library to import: open the editor.
    if (hasPendingLibraryImport()) return 'editor';
    const s = getStoredCurrentScreen();
    if (s === 'presentation') return 'editor';
    // 'home' (the dashboard, removed) and anything unknown open My whiteboards.
    return (SCREENS as readonly string[]).includes(s) ? (s as ScreenType) : 'boards';
  });
  // The document open on the Documents screen ('' = the list).
  const [docId, setDocId] = useState(getCurrentDocId);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => readBool(SIDEBAR_COLLAPSED_KEY, false));
  const [isDarkMode, setIsDarkMode] = useState(() => readBool(DARK_MODE_KEY, false));
  const [focusMode, setFocusMode] = useState(() => readBool(FOCUS_MODE_KEY, false));
  const [storageFull, setStorageFull] = useState(false);
  // Sidebar inside the editor: hidden whenever a board opens, shown with the button in the editor's top bar.
  const [editorSidebar, setEditorSidebar] = useState(false);
  // First launch: a welcome page before Home. A copy that already has boards skips it for good.
  const [showWelcome, setShowWelcome] = useState(() => {
    if (readBool(WELCOME_SEEN_KEY, false)) return false;
    if (projects.length === 0 && !hasPendingLibraryImport()) return true;
    writeBool(WELCOME_SEEN_KEY, true);
    return false;
  });

  const currentProject = projects.find(p => p.id === currentBoardId) ?? projects[0];

  const persist = useCallback((next: WhiteboardProject[]) => {
    setStorageFull(!saveStoredProjects(next));
  }, []);

  const updateProjects = useCallback(
    (fn: (prev: WhiteboardProject[]) => WhiteboardProject[]) => {
      setProjects(prev => {
        const next = fn(prev);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const openDoc = (id: string) => {
    setDocId(id);
    setCurrentDocId(id);
  };

  const handleNavigate = (screen: ScreenType) => {
    // Documents again while one is open: back to the list.
    if (screen === 'documents' && currentScreen === 'documents') openDoc('');
    setCurrentScreen(screen);
    saveStoredCurrentScreen(screen === 'presentation' ? 'editor' : screen);
  };

  const closeWelcome = () => {
    writeBool(WELCOME_SEEN_KEY, true);
    setShowWelcome(false);
    handleNavigate('boards');
  };

  const toggleDarkMode = () => {
    setIsDarkMode(v => {
      writeBool(DARK_MODE_KEY, !v);
      return !v;
    });
  };

  const toggleSidebar = () => {
    setSidebarCollapsed(v => {
      writeBool(SIDEBAR_COLLAPSED_KEY, !v);
      return !v;
    });
  };

  const toggleFocusMode = () => {
    setFocusMode(v => {
      writeBool(FOCUS_MODE_KEY, !v);
      return !v;
    });
  };

  const handleSaveBoard = useCallback(
    (id: string, { elements, appState, contentChanged }: SavePayload) => {
      updateProjects(prev =>
        prev.map(p =>
          p.id === id ? { ...p, elements, appState, updatedAt: contentChanged ? Date.now() : p.updatedAt } : p,
        ),
      );
    },
    [updateProjects],
  );

  const renameBoard = (id: string, title: string) =>
    updateProjects(prev => prev.map(p => (p.id === id ? { ...p, title, updatedAt: Date.now() } : p)));

  const handleOpenBoard = (id: string) => {
    // Opening or creating a board hides the sidebar so the canvas gets the whole width.
    setEditorSidebar(false);
    setCurrentBoardId(id);
    saveStoredCurrentBoardId(id);
    handleNavigate('editor');
  };

  const addAndOpen = (proj: WhiteboardProject) => {
    updateProjects(prev => [proj, ...prev]);
    handleOpenBoard(proj.id);
  };

  const handleCreateNewBoard = () => {
    const now = Date.now();
    addAndOpen({
      id: newProjectId(),
      title: 'Untitled board',
      createdAt: now,
      updatedAt: now,
      category: 'Whiteboard',
      elements: [],
    });
  };

  const handleUseTemplate = (template: BoardTemplate) => addAndOpen(projectFromTemplate(template));

  /** A document on a whiteboard: a new board, or added beside the content of an existing one. Then that board opens. */
  const sendDocumentToBoard = async (title: string, content: BoardContent, boardId: string | null) => {
    await saveFiles(content.files);
    const now = Date.now();
    if (!boardId) {
      addAndOpen({ id: newProjectId(), title, createdAt: now, updatedAt: now, category: 'Document', elements: content.elements });
      return;
    }
    updateProjects(prev =>
      prev.map(p => (p.id === boardId ? { ...p, elements: [...p.elements, ...placeBeside(p.elements, content.elements)], updatedAt: now } : p)),
    );
    handleOpenBoard(boardId);
  };

  const handleToggleFavorite = (id: string) =>
    updateProjects(prev => prev.map(p => (p.id === id ? { ...p, isFavorite: !p.isFavorite } : p)));

  const handleDeleteBoard = (id: string) => {
    const target = projects.find(p => p.id === id);
    if (!target || !window.confirm(`Delete "${target.title}"? This cannot be undone.`)) return;
    const remaining = projects.filter(p => p.id !== id);
    updateProjects(() => remaining);
    if (currentBoardId === id) {
      const next = remaining[0]?.id ?? '';
      setCurrentBoardId(next);
      saveStoredCurrentBoardId(next);
    }
  };

  const handleDuplicateBoard = (id: string) => {
    const target = projects.find(p => p.id === id);
    if (!target) return;
    const now = Date.now();
    updateProjects(prev => [
      { ...target, id: newProjectId(), title: `${target.title} (Copy)`, createdAt: now, updatedAt: now, isFavorite: false },
      ...prev,
    ]);
  };

  // Claude (MCP, desktop app): its tools read the boards and drive the screens through these.
  const projectsRef = useRef(projects);
  useEffect(() => {
    projectsRef.current = projects;
  }, [projects]);
  // Not while presenting (autosave is off then): Claude's edits open the editor first, which ends the presentation.
  const onScreenBoard = currentScreen === 'editor' && !showWelcome ? (currentProject?.id ?? null) : null;
  const leaveWelcome = () => {
    if (!showWelcome) return;
    writeBool(WELCOME_SEEN_KEY, true);
    setShowWelcome(false);
  };
  useMcpBridge({
    projects: () => projectsRef.current,
    openBoardId: () => onScreenBoard,
    openBoard: id => {
      leaveWelcome();
      handleOpenBoard(id);
    },
    createBoard: title => {
      const now = Date.now();
      const proj: WhiteboardProject = { id: newProjectId(), title, createdAt: now, updatedAt: now, category: 'Whiteboard', elements: [] };
      projectsRef.current = [proj, ...projectsRef.current];
      leaveWelcome();
      addAndOpen(proj);
      return proj.id;
    },
    renameBoard,
    openDocumentId: () => (currentScreen === 'documents' ? docId : ''),
    openDocument: id => {
      leaveWelcome();
      openDoc(id);
      if (id) handleNavigate('documents');
    },
  });

  // With no board to open (e.g. the last one was deleted), show My whiteboards instead of an empty editor.
  const screen: ScreenType =
    (currentScreen === 'editor' || currentScreen === 'presentation') && !currentProject ? 'boards' : currentScreen;
  const inEditor = screen === 'editor' || screen === 'presentation';
  // Desktop app: presenting goes full screen without the title strip (hidden above) or the Mac's traffic lights.
  const presenting = screen === 'presentation';
  useEffect(() => {
    window.digidrawDesktop?.setPresenting?.(presenting);
  }, [presenting]);
  // In the editor the sidebar is hidden unless opened from the top bar; presenting and focus mode always hide it.
  const showSidebar = !inEditor || (editorSidebar && screen === 'editor' && !focusMode);

  const boardListProps = {
    onOpenBoard: handleOpenBoard,
    onCreateNewBoard: handleCreateNewBoard,
    onToggleFavorite: handleToggleFavorite,
    onDeleteBoard: handleDeleteBoard,
    onDuplicateBoard: handleDuplicateBoard,
    isDarkMode,
  };

  return (
    <div className={`w-screen h-screen overflow-hidden flex flex-col ${isDarkMode ? 'dark bg-night text-zinc-100' : 'bg-cream text-ink'}`}>
      {hasDesktopTitleBar && screen !== 'presentation' && <DesktopTitleBar isDarkMode={isDarkMode} />}
      {showWelcome ? (
        <WelcomeScreen
          isDarkMode={isDarkMode}
          onStart={closeWelcome}
        />
      ) : (
      <div className="flex-1 min-h-0 flex">
      {showSidebar && (
        <Sidebar
          currentScreen={screen}
          onNavigate={handleNavigate}
          isDarkMode={isDarkMode}
          onToggleDarkMode={toggleDarkMode}
          onCreateNewBoard={handleCreateNewBoard}
          collapsed={sidebarCollapsed}
          onToggleCollapse={toggleSidebar}
          projects={projects}
          currentBoardId={currentProject?.id ?? ''}
          onOpenBoard={handleOpenBoard}
          onToggleFavorite={handleToggleFavorite}
        />
      )}

      <main className="flex-1 min-w-0 h-full overflow-hidden relative flex flex-col">
        {storageFull && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold shadow-xl">
            <AlertTriangle className="w-4 h-4" />
            Browser storage is full. Recent changes were not saved. Export a backup in Settings and delete old boards.
          </div>
        )}

        {screen === 'boards' && (
          <MyWhiteboardsScreen projects={projects} onRenameBoard={renameBoard} {...boardListProps} />
        )}

        {screen === 'favorites' && (
          <MyWhiteboardsScreen
            projects={projects.filter(p => p.isFavorite)}
            onRenameBoard={renameBoard}
            title="Favorites"
            subtitle="Boards you marked with a heart"
            emptyText="No favorites yet. Hover a board and click the heart to pin it here."
            {...boardListProps}
          />
        )}

        {screen === 'templates' && <TemplatesScreen onUseTemplate={handleUseTemplate} isDarkMode={isDarkMode} />}

        {screen === 'documents' && <DocumentsScreen
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            docId={docId}
            onOpenDoc={openDoc}
            boards={projects}
            onSendToBoard={sendDocumentToBoard}
          />}

        {screen === 'settings' && (
          <SettingsScreen
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            projects={projects}
            onRestoreProjects={restored => updateProjects(() => restored)}
          />
        )}

        {inEditor && currentProject && (
          <ArchEditor
            key={currentProject.id}
            project={currentProject}
            isDarkMode={isDarkMode}
            presenting={screen === 'presentation'}
            focusMode={focusMode}
            onToggleFocus={toggleFocusMode}
            sidebarOpen={showSidebar}
            onToggleSidebar={() => setEditorSidebar(v => !v)}
            onToggleDarkMode={toggleDarkMode}
            onSave={handleSaveBoard}
            onTitleChange={title => renameBoard(currentProject.id, title)}
            onBack={() => handleNavigate('boards')}
            onStartPresentation={() => handleNavigate('presentation')}
            onExitPresentation={() => handleNavigate('editor')}
          />
        )}
      </main>
      </div>
      )}
    </div>
  );
}
