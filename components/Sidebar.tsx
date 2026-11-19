'use client';

import React from 'react';
import { 
  Home, 
  FolderKanban, 
  Heart, 
  LayoutTemplate, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Plus,
} from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import { useAppearance } from '@/lib/appearance';

export type ScreenType = 'home' | 'boards' | 'favorites' | 'templates' | 'settings' | 'editor' | 'presentation';

interface SidebarProps {
  currentScreen: ScreenType;
  onNavigate: (screen: ScreenType) => void;
  isDarkMode: boolean;
  onCreateNewBoard: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export default function Sidebar({
  currentScreen,
  onNavigate,
  isDarkMode,
  onCreateNewBoard,
  collapsed,
  onToggleCollapse,
}: SidebarProps) {
  const navItems = [
    { id: 'home' as ScreenType, label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'boards' as ScreenType, label: 'My whiteboards', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'favorites' as ScreenType, label: 'Favorites', icon: <Heart className="w-4 h-4" /> },
    { id: 'templates' as ScreenType, label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" /> },
    { id: 'settings' as ScreenType, label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  const line = isDarkMode ? 'border-night-line' : 'border-sand-line';
  const appearance = useAppearance();

  return (
    <aside className={`h-screen flex flex-col border-r transition-all duration-300 select-none z-40 relative ${
      collapsed ? 'w-16' : 'w-16 md:w-64'
    } ${isDarkMode ? 'bg-night-2 text-zinc-100' : 'bg-paper text-ink'} ${line}`}>
      {/* Brand */}
      <div className={`h-16 px-4 flex items-center justify-between border-b ${line} max-md:justify-center max-md:px-0 ${collapsed ? 'flex-col justify-center h-auto py-3 gap-2' : ''}`}>
        <div className="flex items-center gap-2.5 overflow-hidden">
          <AppLogo size={34} className="shrink-0" />
          {!collapsed && (
            <div className="leading-none min-w-0 max-md:hidden">
              <div className="font-black text-[15px] tracking-tight truncate">{appearance.appName}</div>
              {appearance.tagline && (
                <div className="text-[11px] font-semibold text-brand-500 mt-1 truncate" title={appearance.tagline}>{appearance.tagline}</div>
              )}
            </div>
          )}
        </div>

        <button
          onClick={onToggleCollapse}
          className={`max-md:hidden p-1.5 rounded-lg transition-colors ${isDarkMode ? 'hover:bg-night-3 text-zinc-400' : 'hover:bg-cream text-ink-soft'}`}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* New whiteboard */}
      <div className="p-3">
        <button
          onClick={onCreateNewBoard}
          className={`w-full flex items-center justify-center gap-2 h-10 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[13px] font-bold shadow-[0_8px_24px_-10px_color-mix(in_srgb,var(--color-brand-500)_80%,transparent)] transition-colors ${
            collapsed ? 'px-0' : 'px-4 max-md:px-0'
          }`}
          title="New whiteboard"
        >
          <Plus className="w-4 h-4 shrink-0" strokeWidth={2.5} />
          {!collapsed && <span className="truncate max-md:hidden">New whiteboard</span>}
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-2 space-y-0.5 overflow-y-auto">
        {!collapsed && (
          <p className={`max-md:hidden px-3 pt-1 pb-2 font-mono text-[10px] uppercase tracking-[0.14em] ${isDarkMode ? 'text-zinc-600' : 'text-ink-soft/70'}`}>
            {'// navigate'}
          </p>
        )}
        {navItems.map((item, index) => {
          const isActive = currentScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`relative w-full flex items-center gap-3 px-3 h-10 rounded-lg text-[13px] transition-colors ${
                isActive
                  ? isDarkMode
                    ? 'bg-brand-500/10 text-brand-400 font-bold'
                    : 'bg-brand-100/60 text-brand-700 font-bold'
                  : isDarkMode
                  ? 'text-zinc-400 hover:bg-night-3 hover:text-zinc-100 font-medium'
                  : 'text-ink-soft hover:bg-cream hover:text-ink font-medium'
              } ${collapsed ? 'justify-center px-0' : 'max-md:justify-center max-md:px-0'}`}
              title={item.label}
              aria-current={isActive ? 'page' : undefined}
            >
              {isActive && <span aria-hidden className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-brand-500" />}
              <span className="shrink-0">{item.icon}</span>
              {!collapsed && <span className="truncate max-md:hidden">{item.label}</span>}
              {!collapsed && (
                <span className={`ml-auto font-mono text-[10px] max-md:hidden ${isActive ? 'text-brand-500' : isDarkMode ? 'text-zinc-600' : 'text-ink-soft/60'}`}>
                  {String(index + 1).padStart(2, '0')}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {!collapsed && (
        <div className={`max-md:hidden px-4 py-3 border-t ${line} font-mono text-[10.5px] flex items-center gap-2 ${isDarkMode ? 'text-zinc-500' : 'text-ink-soft'}`}>
          <span className="ad-pulse w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span className="truncate">local · saved in this browser</span>
        </div>
      )}
    </aside>
  );
}
