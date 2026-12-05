'use client';

import React, { useState } from 'react';
import {
  Home,
  FolderKanban,
  Heart,
  LayoutTemplate,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  ChevronDown,
  Plus,
  Moon,
  Sun,
  PanelsTopLeft,
  FileText,
} from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import { UpdateNotice } from '@/components/UpdateNotice';
import { useAppearance } from '@/lib/appearance';
import type { WhiteboardProject } from '@/types/whiteboard';

export type ScreenType = 'home' | 'boards' | 'favorites' | 'templates' | 'documents' | 'settings' | 'editor' | 'presentation';

/** Boards listed under "Boards" (most recently edited first); the rest are on My whiteboards. */
const RECENT_LIMIT = 12;

interface SidebarProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onCreateNewBoard: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  projects: WhiteboardProject[];
  /** The board open in the editor (highlighted while editing). */
  currentBoardId: string;
  onOpenBoard: (id: string) => void;
  onToggleFavorite: (id: string) => void;
}

/**
 * App navigation: brand row, screens, and the boards as a list (favorites first),
 * like a notes app's page tree. Shown on every screen, including the editor.
 */
export default function Sidebar({
  currentScreen,
  onNavigate,
  isDarkMode,
  onToggleDarkMode,
  onCreateNewBoard,
  collapsed,
  onToggleCollapse,
  projects,
  currentBoardId,
  onOpenBoard,
  onToggleFavorite,
}: SidebarProps) {
  const appearance = useAppearance();
  const [favoritesOpen, setFavoritesOpen] = useState(true);
  const [boardsOpen, setBoardsOpen] = useState(true);

  const navItems = [
    { id: 'home' as ScreenType, label: 'Home', icon: Home },
    { id: 'boards' as ScreenType, label: 'My whiteboards', icon: FolderKanban },
    { id: 'templates' as ScreenType, label: 'Templates', icon: LayoutTemplate },
    { id: 'documents' as ScreenType, label: 'Documents', icon: FileText },
  ];

  const inEditor = currentScreen === 'editor' || currentScreen === 'presentation';
  const favorites = projects.filter(p => p.isFavorite);
  const recent = [...projects].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, RECENT_LIMIT);

  const t = isDarkMode
    ? {
        aside: 'bg-night-2 text-zinc-100 border-night-line',
        line: 'border-night-line',
        row: 'text-zinc-300 hover:bg-night-3 hover:text-white',
        active: 'bg-night-3 text-white',
        heading: 'text-zinc-100',
        muted: 'text-zinc-500',
        iconBtn: 'bg-night-3 text-zinc-300 hover:text-white hover:bg-night-line',
        ghostBtn: 'text-zinc-400 hover:text-white hover:bg-night-3',
      }
    : {
        aside: 'bg-paper text-ink border-sand-line',
        line: 'border-sand-line',
        row: 'text-ink-soft hover:bg-cream hover:text-ink',
        active: 'bg-sand/70 text-ink',
        heading: 'text-ink',
        muted: 'text-ink-soft/70',
        iconBtn: 'bg-cream text-ink-soft hover:text-ink hover:bg-sand',
        ghostBtn: 'text-ink-soft hover:text-ink hover:bg-cream',
      };

  /** Labels are hidden when collapsed, and on small screens (the sidebar is an icon rail there). */
  const label = collapsed ? 'hidden' : 'truncate max-md:hidden';
  const rowLayout = collapsed ? 'justify-center px-0' : 'px-3 max-md:justify-center max-md:px-0';

  const sectionHeader = (title: string, open: boolean, onToggle: () => void, action?: React.ReactNode) => (
    <div className="flex items-center gap-1 pl-3 pr-1.5 pt-4 pb-1 max-md:hidden">
      <button
        onClick={onToggle}
        aria-expanded={open}
        className={`flex-1 flex items-center justify-between text-left text-[14px] font-semibold ${t.heading}`}
      >
        <span>{title}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${open ? '' : '-rotate-90'} ${t.muted}`} />
      </button>
      {action}
    </div>
  );

  const boardRow = (p: WhiteboardProject) => {
    const active = inEditor && p.id === currentBoardId;
    return (
      <div key={p.id} className={`group relative flex items-center h-9 rounded-lg transition-colors ${active ? t.active : t.row}`}>
        <button
          onClick={() => onOpenBoard(p.id)}
          className="flex-1 min-w-0 h-full flex items-center gap-2.5 pl-3 pr-8 text-[13.5px] font-medium"
          title={p.title}
          aria-current={active ? 'page' : undefined}
        >
          <PanelsTopLeft className={`w-4 h-4 shrink-0 ${active ? 'text-brand-400' : t.muted}`} />
          <span className="truncate">{p.title}</span>
        </button>
        <button
          onClick={() => onToggleFavorite(p.id)}
          title={p.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-label={p.isFavorite ? `Remove ${p.title} from favorites` : `Add ${p.title} to favorites`}
          className={`absolute right-1.5 p-1 rounded-md transition-opacity ${t.ghostBtn} ${
            p.isFavorite ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${p.isFavorite ? 'fill-brand-500 text-brand-500' : ''}`} />
        </button>
      </div>
    );
  };

  return (
    <aside
      className={`h-full shrink-0 flex flex-col border-r transition-[width] duration-300 select-none z-40 relative ${
        collapsed ? 'w-16' : 'w-16 md:w-64'
      } ${t.aside}`}
    >
      {/* Brand row */}
      <div
        className={`h-14 shrink-0 flex items-center gap-2 ${
          collapsed ? 'flex-col justify-center h-auto py-3' : 'px-4 max-md:justify-center max-md:px-0'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1 max-md:flex-none">
          <AppLogo size={28} className="shrink-0" />
          {!collapsed && (
            <div className="leading-tight min-w-0 max-md:hidden">
              <div className="font-bold text-[17px] tracking-tight truncate">{appearance.appName}</div>
              {appearance.tagline && (
                <div className={`text-[10.5px] truncate ${t.muted}`} title={appearance.tagline}>{appearance.tagline}</div>
              )}
            </div>
          )}
        </div>
        <div className={`flex items-center gap-1.5 max-md:hidden ${collapsed ? 'flex-col' : ''}`}>
          <button
            onClick={onToggleDarkMode}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${t.iconBtn}`}
            title={isDarkMode ? 'Light mode' : 'Dark mode'}
            aria-label={isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={onToggleCollapse}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${t.iconBtn}`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronsRight className="w-4 h-4" /> : <ChevronsLeft className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* New whiteboard */}
      <div className="px-3 pt-1 pb-2">
        <button
          onClick={onCreateNewBoard}
          className={`w-full flex items-center gap-2 h-9 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-[13px] font-semibold transition-colors ${
            collapsed ? 'justify-center px-0' : 'px-3 max-md:justify-center max-md:px-0'
          }`}
          title="New whiteboard"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
          <span className={label}>New whiteboard</span>
        </button>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto px-2 pb-3">
        {/* Screens */}
        <div className="space-y-0.5">
          {navItems.map(item => {
            const isActive = currentScreen === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 h-9 rounded-lg text-[14px] font-medium transition-colors ${
                  isActive ? t.active : t.row
                } ${rowLayout}`}
                title={item.label}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-400' : ''}`} />
                <span className={label}>{item.label}</span>
              </button>
            );
          })}
          {/* Collapsed: favorites as an icon (the board lists need labels). */}
          {collapsed && (
            <button
              onClick={() => onNavigate('favorites')}
              className={`w-full flex items-center justify-center h-9 rounded-lg transition-colors ${currentScreen === 'favorites' ? t.active : t.row}`}
              title="Favorites"
              aria-current={currentScreen === 'favorites' ? 'page' : undefined}
            >
              <Heart className="w-4 h-4" />
            </button>
          )}
        </div>

        {!collapsed && (
          <>
            {/* Favorites */}
            {sectionHeader(
              'Favorites',
              favoritesOpen,
              () => setFavoritesOpen(v => !v),
              <button
                onClick={() => onNavigate('favorites')}
                className={`text-[11px] font-medium px-1.5 py-0.5 rounded-md ${t.ghostBtn}`}
                title="Open Favorites"
              >
                All
              </button>,
            )}
            {favoritesOpen && (
              <div className="space-y-0.5 max-md:hidden">
                {favorites.length ? (
                  favorites.map(boardRow)
                ) : (
                  <p className={`px-3 py-1.5 text-[12px] ${t.muted}`}>Click the heart on a board to pin it here.</p>
                )}
              </div>
            )}

            {/* Boards */}
            {sectionHeader(
              'Boards',
              boardsOpen,
              () => setBoardsOpen(v => !v),
              <button
                onClick={onCreateNewBoard}
                className="w-6 h-6 rounded-full flex items-center justify-center bg-brand-500/15 text-brand-400 hover:bg-brand-500 hover:text-white transition-colors"
                title="New whiteboard"
                aria-label="New whiteboard"
              >
                <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>,
            )}
            {boardsOpen && (
              <div className="space-y-0.5 max-md:hidden">
                {recent.length ? (
                  recent.map(boardRow)
                ) : (
                  <p className={`px-3 py-1.5 text-[12px] ${t.muted}`}>No boards yet.</p>
                )}
                {projects.length > RECENT_LIMIT && (
                  <button
                    onClick={() => onNavigate('boards')}
                    className={`w-full text-left px-3 h-8 rounded-lg text-[12.5px] font-medium ${t.row}`}
                  >
                    All {projects.length} boards…
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </nav>

      {/* Footer */}
      <div className={`shrink-0 px-2 py-2 border-t ${t.line}`}>
        {/* Desktop app only, when GitHub has a newer release. */}
        <UpdateNotice isDarkMode={isDarkMode} collapsed={collapsed} />
        <button
          onClick={() => onNavigate('settings')}
          className={`w-full flex items-center gap-2.5 h-9 rounded-lg text-[14px] font-medium transition-colors ${
            currentScreen === 'settings' ? t.active : t.row
          } ${rowLayout}`}
          title="Settings"
          aria-current={currentScreen === 'settings' ? 'page' : undefined}
        >
          <Settings className={`w-4 h-4 shrink-0 ${currentScreen === 'settings' ? 'text-brand-400' : ''}`} />
          <span className={label}>Settings</span>
        </button>
        {!collapsed && (
          <div className={`max-md:hidden flex items-center gap-2 px-3 pt-2 pb-1 text-[11.5px] ${t.muted}`}>
            <span className="ad-pulse w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span className="truncate">Saved in this browser</span>
          </div>
        )}
      </div>
    </aside>
  );
}
