'use client';

import React, { useCallback, useState } from 'react';
import {
  getStoredProjects,
  saveStoredProjects,
  getStoredCurrentBoardId,
  saveStoredCurrentBoardId,
  getStoredCurrentScreen,
  saveStoredCurrentScreen,
  newProjectId,
  projectFromTemplate,
} from '@/lib/storage';
import type { BoardTemplate } from '@/lib/templates';
import { hasPendingLibraryImport } from '@/lib/libraryPacks';
import type { WhiteboardProject } from '@/types/whiteboard';
import Sidebar, { ScreenType } from '@/components/Sidebar';
import DashboardScreen from '@/components/screens/DashboardScreen';
import MyWhiteboardsScreen from '@/components/screens/MyWhiteboardsScreen';
import TemplatesScreen from '@/components/screens/TemplatesScreen';
import SettingsScreen from '@/components/screens/SettingsScreen';
import ArchEditor, { SavePayload } from '@/components/ArchEditor';
import { AlertTriangle } from 'lucide-react';

const DARK_MODE_KEY = 'archdraw_dark_mode_v1';
const FOCUS_MODE_KEY = 'archdraw_focus_mode_v1';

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
  const [projects, setProjects] = useState<WhiteboardProject[]>(getStoredProjects);
  const [currentBoardId, setCurrentBoardId] = useState<string>(getStoredCurrentBoardId);
  const [currentScreen, setCurrentScreen] = useState<ScreenType>(() => {
    // Returning from libraries.excalidraw.com with a library to import: open the editor.
    if (hasPendingLibraryImport()) return 'editor';
    const s = getStoredCurrentScreen() as ScreenType;
    return s === 'presentation' ? 'editor' : s;
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => readBool(DARK_MODE_KEY, true));
  const [focusMode, setFocusMode] = useState(() => readBool(FOCUS_MODE_KEY, false));
  const [storageFull, setStorageFull] = useState(false);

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

  const handleNavigate = (screen: ScreenType) => {
    setCurrentScreen(screen);
    saveStoredCurrentScreen(screen === 'presentation' ? 'editor' : screen);
  };

  const toggleDarkMode = () => {
    setIsDarkMode(v => {
      writeBool(DARK_MODE_KEY, !v);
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
      title: 'Untitled Architecture',
      createdAt: now,
      updatedAt: now,
      category: 'Software Architecture',
      elements: [],
    });
  };

  const handleUseTemplate = (template: BoardTemplate) => addAndOpen(projectFromTemplate(template));

  const handleToggleFavorite = (id: string) =>
    updateProjects(prev => prev.map(p => (p.id === id ? { ...p, isFavorite: !p.isFavorite } : p)));

  const handleDeleteBoard = (id: string) => {
    if (projects.length <= 1) return;
    const target = projects.find(p => p.id === id);
    if (target && !window.confirm(`Delete "${target.title}"? This cannot be undone.`)) return;
    const remaining = projects.filter(p => p.id !== id);
    updateProjects(() => remaining);
    if (currentBoardId === id) {
      setCurrentBoardId(remaining[0].id);
      saveStoredCurrentBoardId(remaining[0].id);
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

  const inEditor = currentScreen === 'editor' || currentScreen === 'presentation';
  const showSidebar = !inEditor;

  const boardListProps = {
    onOpenBoard: handleOpenBoard,
    onCreateNewBoard: handleCreateNewBoard,
    onToggleFavorite: handleToggleFavorite,
    onDeleteBoard: handleDeleteBoard,
    onDuplicateBoard: handleDuplicateBoard,
    isDarkMode,
  };

  return (
    <div className={`w-screen h-screen overflow-hidden flex ${isDarkMode ? 'dark bg-night text-zinc-100' : 'bg-cream text-ink'}`}>
      {showSidebar && (
        <Sidebar
          currentScreen={currentScreen}
          onNavigate={handleNavigate}
          isDarkMode={isDarkMode}
          onCreateNewBoard={handleCreateNewBoard}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />
      )}

      <main className="flex-1 h-screen overflow-hidden relative flex flex-col">
        {storageFull && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[200] flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold shadow-xl">
            <AlertTriangle className="w-4 h-4" />
            Browser storage is full. Recent changes were not saved. Export a backup in Settings and delete old boards.
          </div>
        )}

        {currentScreen === 'home' && (
          <DashboardScreen projects={projects} onNavigate={handleNavigate} onUseTemplate={handleUseTemplate} {...boardListProps} />
        )}

        {currentScreen === 'boards' && (
          <MyWhiteboardsScreen projects={projects} onRenameBoard={renameBoard} {...boardListProps} />
        )}

        {currentScreen === 'favorites' && (
          <MyWhiteboardsScreen projects={projects.filter(p => p.isFavorite)} onRenameBoard={renameBoard} {...boardListProps} />
        )}

        {currentScreen === 'templates' && <TemplatesScreen onUseTemplate={handleUseTemplate} isDarkMode={isDarkMode} />}

        {currentScreen === 'settings' && (
          <SettingsScreen
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            projects={projects}
            onRestoreProjects={restored => updateProjects(() => restored)}
            isDarkModePreference={isDarkMode}
          />
        )}

        {inEditor && currentProject && (
          <ArchEditor
            key={currentProject.id}
            project={currentProject}
            isDarkMode={isDarkMode}
            presenting={currentScreen === 'presentation'}
            focusMode={focusMode}
            onToggleFocus={toggleFocusMode}
            onToggleDarkMode={toggleDarkMode}
            onSave={handleSaveBoard}
            onTitleChange={title => renameBoard(currentProject.id, title)}
            onBack={() => handleNavigate('home')}
            onStartPresentation={() => handleNavigate('presentation')}
            onExitPresentation={() => handleNavigate('editor')}
          />
        )}
      </main>
    </div>
  );
}
