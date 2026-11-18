'use client';

import React, { useState, useEffect } from 'react';
import { 
  getStoredProjects, 
  saveStoredProjects, 
  getStoredCurrentBoardId, 
  saveStoredCurrentBoardId,
  getStoredCurrentScreen,
  saveStoredCurrentScreen,
  TEMPLATES 
} from '@/lib/storage';
import { WhiteboardProject, WhiteboardElement, ToolType } from '@/types/whiteboard';
import Sidebar, { ScreenType } from '@/components/Sidebar';
import DashboardScreen from '@/components/screens/DashboardScreen';
import MyWhiteboardsScreen from '@/components/screens/MyWhiteboardsScreen';
import TemplatesScreen from '@/components/screens/TemplatesScreen';
import SettingsScreen from '@/components/screens/SettingsScreen';
import PresentationView from '@/components/screens/PresentationView';

import Navbar from '@/components/Navbar';
import Toolbar, { ToolConfig } from '@/components/Toolbar';
import ToolbarCustomizeModal from '@/components/ToolbarCustomizeModal';
import ContextToolbar from '@/components/ContextToolbar';
import BottomControls from '@/components/BottomControls';
import Canvas from '@/components/Canvas';
import AiDiagramModal from '@/components/AiDiagramModal';
import ExportModal from '@/components/ExportModal';
import HelpModal from '@/components/HelpModal';
import { Upload, Eye } from 'lucide-react';

const DEFAULT_TOOL_CONFIGS: ToolConfig[] = [
  { type: 'selection', label: 'Selection', enabled: true },
  { type: 'hand', label: 'Hand / Pan', enabled: true },
  { type: 'pencil', label: 'Freehand Pencil', enabled: true },
  { type: 'eraser', label: 'Eraser', enabled: true },
  { type: 'rectangle', label: 'Rectangle', enabled: true },
  { type: 'ellipse', label: 'Ellipse', enabled: true },
  { type: 'diamond', label: 'Diamond', enabled: true },
  { type: 'arrow', label: 'Arrow', enabled: true },
  { type: 'line', label: 'Line', enabled: true },
  { type: 'text', label: 'Text', enabled: true },
  { type: 'sticky', label: 'Sticky Note', enabled: true },
  { type: 'server', label: 'Server Node', enabled: true },
  { type: 'db', label: 'Database', enabled: true },
  { type: 'cloud', label: 'Cloud Service', enabled: true },
  { type: 'client', label: 'Client / User', enabled: true },
  { type: 'api', label: 'API Gateway', enabled: true },
  { type: 'laser', label: 'Laser Pointer', enabled: true },
];

const TOOLBAR_CONFIG_KEY = 'archdraw_toolbar_configs_v4';
const DRAW_EXPLAIN_MODE_KEY = 'archdraw_draw_explain_mode_v2';

export default function WhiteboardApp() {
  const [projects, setProjects] = useState<WhiteboardProject[]>(getStoredProjects);
  const [currentBoardId, setCurrentBoardId] = useState<string>(getStoredCurrentBoardId);
  const [currentScreen, setCurrentScreen] = useState<ScreenType>(() => getStoredCurrentScreen() as ScreenType);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [currentTool, setCurrentTool] = useState<ToolType>('selection');
  const [selectedElementIds, setSelectedElementIds] = useState<string[]>([]);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [gridType, setGridType] = useState<'dots' | 'lines' | 'none'>('dots');

  const [drawAndExplainMode, setDrawAndExplainMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = localStorage.getItem(DRAW_EXPLAIN_MODE_KEY);
      return saved !== null ? JSON.parse(saved) : true;
    } catch (e) {
      return true;
    }
  });

  const [toolConfigs, setToolConfigs] = useState<ToolConfig[]>(() => {
    if (typeof window === 'undefined') return DEFAULT_TOOL_CONFIGS;
    try {
      const saved = localStorage.getItem(TOOLBAR_CONFIG_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_TOOL_CONFIGS;
    } catch (e) {
      return DEFAULT_TOOL_CONFIGS;
    }
  });

  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  const [undoStack, setUndoStack] = useState<WhiteboardElement[][]>([]);
  const [redoStack, setRedoStack] = useState<WhiteboardElement[][]>([]);

  const defaultProject: WhiteboardProject = {
    id: 'default',
    title: 'Untitled Whiteboard',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    elements: [],
    viewState: { panX: 100, panY: 100, zoom: 1 }
  };

  const currentProject = projects.find(p => p.id === currentBoardId) || projects[0] || defaultProject;
  const elements = currentProject.elements;
  const panX = currentProject.viewState.panX;
  const panY = currentProject.viewState.panY;
  const zoom = currentProject.viewState.zoom;

  const handleNavigate = (screen: ScreenType) => {
    setCurrentScreen(screen);
    saveStoredCurrentScreen(screen);
  };

  const updateProjectsState = (newProjects: WhiteboardProject[]) => {
    setProjects(newProjects);
    saveStoredProjects(newProjects);
  };

  const updateCurrentProjectElements = (newElements: WhiteboardElement[], newViewState?: { panX: number; panY: number; zoom: number }) => {
    setUndoStack(prev => [...prev, elements]);
    setRedoStack([]);

    const updated = projects.map(p => {
      if (p.id === currentBoardId) {
        return {
          ...p,
          updatedAt: Date.now(),
          elements: newElements,
          viewState: newViewState || p.viewState
        };
      }
      return p;
    });

    updateProjectsState(updated);
  };

  const handleTitleChange = (newTitle: string) => {
    const updated = projects.map(p => {
      if (p.id === currentBoardId) {
        return { ...p, title: newTitle, updatedAt: Date.now() };
      }
      return p;
    });
    updateProjectsState(updated);
  };

  const handleOpenBoard = (id: string) => {
    setCurrentBoardId(id);
    saveStoredCurrentBoardId(id);
    setSelectedElementIds([]);
    setUndoStack([]);
    setRedoStack([]);
    handleNavigate('editor');
  };

  const handleCreateNewBoard = () => {
    const newProj: WhiteboardProject = {
      id: 'proj-' + Math.random().toString(36).substr(2, 9),
      title: 'Untitled Architecture',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      category: 'Software Architecture',
      viewState: { panX: 100, panY: 100, zoom: 1 },
      elements: []
    };
    const updated = [newProj, ...projects];
    updateProjectsState(updated);
    handleOpenBoard(newProj.id);
  };

  const handleToggleFavorite = (id: string) => {
    const updated = projects.map(p => p.id === id ? { ...p, isFavorite: !p.isFavorite } : p);
    updateProjectsState(updated);
  };

  const handleDeleteBoard = (id: string) => {
    if (projects.length <= 1) return;
    const updated = projects.filter(p => p.id !== id);
    updateProjectsState(updated);
    if (currentBoardId === id) {
      setCurrentBoardId(updated[0].id);
      saveStoredCurrentBoardId(updated[0].id);
    }
  };

  const handleDuplicateBoard = (id: string) => {
    const target = projects.find(p => p.id === id);
    if (!target) return;
    const duplicated: WhiteboardProject = {
      ...target,
      id: 'proj-' + Math.random().toString(36).substr(2, 9),
      title: `${target.title} (Copy)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isFavorite: false,
    };
    updateProjectsState([duplicated, ...projects]);
  };

  const handleUseTemplate = (template: any) => {
    const newProj: WhiteboardProject = {
      ...template,
      id: 'proj-' + Math.random().toString(36).substr(2, 9),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isFavorite: false,
    };
    updateProjectsState([newProj, ...projects]);
    handleOpenBoard(newProj.id);
  };

  // Toolbar Customization Handlers
  const handleToggleTool = (type: ToolType) => {
    const updated = toolConfigs.map(t => t.type === type ? { ...t, enabled: !t.enabled } : t);
    setToolConfigs(updated);
    localStorage.setItem(TOOLBAR_CONFIG_KEY, JSON.stringify(updated));
  };

  const handleMoveTool = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= toolConfigs.length) return;
    const updated = [...toolConfigs];
    const temp = updated[index];
    updated[index] = updated[targetIndex];
    updated[targetIndex] = temp;
    setToolConfigs(updated);
    localStorage.setItem(TOOLBAR_CONFIG_KEY, JSON.stringify(updated));
  };

  const handleResetTools = () => {
    setToolConfigs(DEFAULT_TOOL_CONFIGS);
    localStorage.setItem(TOOLBAR_CONFIG_KEY, JSON.stringify(DEFAULT_TOOL_CONFIGS));
  };

  const handleToggleDrawAndExplain = () => {
    const next = !drawAndExplainMode;
    setDrawAndExplainMode(next);
    localStorage.setItem(DRAW_EXPLAIN_MODE_KEY, JSON.stringify(next));
  };

  // Undo / Redo
  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack(prev => [elements, ...prev]);
    setUndoStack(prev => prev.slice(0, prev.length - 1));

    const updated = projects.map(p => p.id === currentBoardId ? { ...p, elements: previous, updatedAt: Date.now() } : p);
    updateProjectsState(updated);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setUndoStack(prev => [...prev, elements]);
    setRedoStack(prev => prev.slice(1));

    const updated = projects.map(p => p.id === currentBoardId ? { ...p, elements: next, updatedAt: Date.now() } : p);
    updateProjectsState(updated);
  };

  const selectedElements = elements.filter(el => selectedElementIds.includes(el.id));

  return (
    <div className={`w-screen h-screen overflow-hidden flex select-none ${isDarkMode ? 'dark bg-zinc-950 text-zinc-100' : 'bg-zinc-50 text-zinc-900'}`}>
      {currentScreen !== 'presentation' && !(currentScreen === 'editor' && drawAndExplainMode) && (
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
        {currentScreen === 'home' && (
          <DashboardScreen
            projects={projects}
            onOpenBoard={handleOpenBoard}
            onCreateNewBoard={handleCreateNewBoard}
            onToggleFavorite={handleToggleFavorite}
            onDeleteBoard={handleDeleteBoard}
            onDuplicateBoard={handleDuplicateBoard}
            onNavigate={handleNavigate}
            isDarkMode={isDarkMode}
          />
        )}

        {currentScreen === 'boards' && (
          <MyWhiteboardsScreen
            projects={projects}
            onOpenBoard={handleOpenBoard}
            onCreateNewBoard={handleCreateNewBoard}
            onToggleFavorite={handleToggleFavorite}
            onDeleteBoard={handleDeleteBoard}
            onDuplicateBoard={handleDuplicateBoard}
            onRenameBoard={(id, newTitle) => {
              const updated = projects.map(p => p.id === id ? { ...p, title: newTitle } : p);
              updateProjectsState(updated);
            }}
            isDarkMode={isDarkMode}
          />
        )}

        {currentScreen === 'favorites' && (
          <MyWhiteboardsScreen
            projects={projects.filter(p => p.isFavorite)}
            onOpenBoard={handleOpenBoard}
            onCreateNewBoard={handleCreateNewBoard}
            onToggleFavorite={handleToggleFavorite}
            onDeleteBoard={handleDeleteBoard}
            onDuplicateBoard={handleDuplicateBoard}
            onRenameBoard={(id, newTitle) => {
              const updated = projects.map(p => p.id === id ? { ...p, title: newTitle } : p);
              updateProjectsState(updated);
            }}
            isDarkMode={isDarkMode}
          />
        )}

        {currentScreen === 'templates' && (
          <TemplatesScreen
            onUseTemplate={handleUseTemplate}
            isDarkMode={isDarkMode}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            isDarkMode={isDarkMode}
            onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
            projects={projects}
            onRestoreProjects={(restored) => updateProjectsState(restored)}
            isDarkModePreference={isDarkMode}
          />
        )}

        {currentScreen === 'editor' && (
          <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
            {!drawAndExplainMode ? (
              <Navbar
                title={currentProject.title}
                onTitleChange={handleTitleChange}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                zoom={zoom}
                onZoomIn={() => updateCurrentProjectElements(elements, { panX, panY, zoom: Math.min(5, zoom * 1.15) })}
                onZoomOut={() => updateCurrentProjectElements(elements, { panX, panY, zoom: Math.max(0.1, zoom / 1.15) })}
                onResetZoom={() => updateCurrentProjectElements(elements, { panX, panY, zoom: 1 })}
                isDarkMode={isDarkMode}
                onToggleDarkMode={() => setIsDarkMode(!isDarkMode)}
                gridType={gridType}
                onToggleGrid={() => setGridType(gridType === 'dots' ? 'lines' : gridType === 'lines' ? 'none' : 'dots')}
                onOpenBoards={() => handleNavigate('boards')}
                onOpenAiModal={() => setIsAiModalOpen(true)}
                onOpenExportModal={() => setIsExportModalOpen(true)}
                onOpenHelpModal={() => setIsHelpModalOpen(true)}
                presentationMode={false}
                onTogglePresentation={() => handleNavigate('presentation')}
                drawAndExplainMode={drawAndExplainMode}
                onToggleDrawAndExplain={handleToggleDrawAndExplain}
              />
            ) : (
              /* Minimalist Miro Lite Header matching exact reference screenshot */
              <div className="absolute top-4 left-4 z-30 flex items-center space-x-3">
                <div 
                  onClick={handleToggleDrawAndExplain}
                  className="flex items-center space-x-2 bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xl cursor-pointer hover:border-indigo-500 transition-all group"
                  title="Click to exit Draw & Explain mode"
                >
                  <span className="font-black text-base tracking-tighter text-zinc-900 dark:text-zinc-100 font-sans">miro</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 bg-indigo-600 text-white rounded-md">lite</span>
                </div>

                <button
                  onClick={() => setIsExportModalOpen(true)}
                  className="p-2 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xl hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-zinc-700 dark:text-zinc-300"
                  title="Export / Upload"
                >
                  <Upload className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex-1 relative overflow-hidden">
              <Toolbar
                currentTool={currentTool}
                onSelectTool={setCurrentTool}
                toolConfigs={toolConfigs}
                onOpenCustomize={() => setIsCustomizeModalOpen(true)}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                isDarkMode={isDarkMode}
              />

              <ContextToolbar
                selectedElements={selectedElements}
                onUpdateElement={(id, updates) => {
                  const updated = elements.map(el => el.id === id ? { ...el, ...updates } : el);
                  updateCurrentProjectElements(updated);
                }}
                onDeleteSelected={() => {
                  const filtered = elements.filter(el => !selectedElementIds.includes(el.id));
                  updateCurrentProjectElements(filtered);
                  setSelectedElementIds([]);
                }}
                onDuplicateSelected={() => {
                  const toDup = elements.filter(el => selectedElementIds.includes(el.id));
                  const duped = toDup.map(el => ({ ...el, id: 'el-' + Math.random().toString(36).substr(2, 9), x: el.x + 30, y: el.y + 30 }));
                  updateCurrentProjectElements([...elements, ...duped]);
                  setSelectedElementIds(duped.map(d => d.id));
                }}
                onBringForward={() => {
                  const selSet = new Set(selectedElementIds);
                  const sel = elements.filter(el => selSet.has(el.id));
                  const unsel = elements.filter(el => !selSet.has(el.id));
                  updateCurrentProjectElements([...unsel, ...sel]);
                }}
                onSendBackward={() => {
                  const selSet = new Set(selectedElementIds);
                  const sel = elements.filter(el => selSet.has(el.id));
                  const unsel = elements.filter(el => !selSet.has(el.id));
                  updateCurrentProjectElements([...sel, ...unsel]);
                }}
                isDarkMode={isDarkMode}
              />

              {!drawAndExplainMode && (
                <BottomControls
                  zoom={zoom}
                  onZoomIn={() => updateCurrentProjectElements(elements, { panX, panY, zoom: Math.min(5, zoom * 1.15) })}
                  onZoomOut={() => updateCurrentProjectElements(elements, { panX, panY, zoom: Math.max(0.1, zoom / 1.15) })}
                  onResetZoom={() => updateCurrentProjectElements(elements, { panX, panY, zoom: 1 })}
                  onOpenHelpModal={() => setIsHelpModalOpen(true)}
                  isDarkMode={isDarkMode}
                />
              )}

              <Canvas
                elements={elements}
                selectedElementIds={selectedElementIds}
                currentTool={currentTool}
                panX={panX}
                panY={panY}
                zoom={zoom}
                isDarkMode={isDarkMode}
                gridType={gridType}
                presentationMode={false}
                onUpdateElement={(id, updates) => {
                  const updated = elements.map(el => el.id === id ? { ...el, ...updates } : el);
                  updateCurrentProjectElements(updated);
                }}
                onAddElement={(newEl) => updateCurrentProjectElements([...elements, newEl])}
                onSelectElements={setSelectedElementIds}
                onPanChange={(x, y) => updateCurrentProjectElements(elements, { panX: x, panY: y, zoom })}
                onZoomChange={(newZoom) => updateCurrentProjectElements(elements, { panX, panY, zoom: newZoom })}
              />
            </div>
          </div>
        )}

        {currentScreen === 'presentation' && (
          <PresentationView
            projectTitle={currentProject.title}
            elements={elements}
            isDarkMode={isDarkMode}
            onExit={() => handleNavigate('editor')}
          />
        )}
      </main>

      <ToolbarCustomizeModal
        isOpen={isCustomizeModalOpen}
        onClose={() => setIsCustomizeModalOpen(false)}
        toolConfigs={toolConfigs}
        onToggleTool={handleToggleTool}
        onMoveTool={handleMoveTool}
        onResetTools={handleResetTools}
        isDarkMode={isDarkMode}
      />

      <AiDiagramModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onAddElements={(newEls) => updateCurrentProjectElements([...elements, ...newEls])}
        isDarkMode={isDarkMode}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title={currentProject.title}
        elements={elements}
        isDarkMode={isDarkMode}
      />

      <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}
