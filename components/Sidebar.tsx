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
  Presentation
} from 'lucide-react';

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
    { id: 'boards' as ScreenType, label: 'My Whiteboards', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'favorites' as ScreenType, label: 'Favorites', icon: <Heart className="w-4 h-4" /> },
    { id: 'templates' as ScreenType, label: 'Templates', icon: <LayoutTemplate className="w-4 h-4" /> },
    { id: 'settings' as ScreenType, label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <aside className={`h-screen flex flex-col border-r transition-all duration-300 select-none z-40 relative ${
      collapsed ? 'w-16' : 'w-64'
    } ${
      isDarkMode ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-zinc-200 text-zinc-800'
    }`}>
      {/* Brand Header */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-inherit">
        {!collapsed && (
          <div className="flex items-center space-x-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white font-bold shadow-md flex-shrink-0">
              A
            </div>
            <span className="font-bold text-sm tracking-tight truncate">ArchDraw Studio</span>
          </div>
        )}
        {collapsed && (
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 flex items-center justify-center text-white font-bold shadow-md mx-auto">
            A
          </div>
        )}

        <button
          onClick={onToggleCollapse}
          className={`p-1.5 rounded-lg transition-colors hover:bg-zinc-200 dark:hover:bg-zinc-800 ${collapsed ? 'mx-auto mt-2' : ''}`}
          title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* New Whiteboard Button */}
      <div className="p-3">
        <button
          onClick={onCreateNewBoard}
          className={`w-full flex items-center justify-center space-x-2 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all transform hover:scale-[1.02] ${
            collapsed ? 'px-0' : ''
          }`}
          title="Create New Whiteboard"
        >
          <Plus className="w-4 h-4 flex-shrink-0" />
          {!collapsed && <span className="truncate">New Whiteboard</span>}
        </button>
      </div>

      {/* Navigation Links */}
      <div className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = currentScreen === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all group ${
                isActive
                  ? 'bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-semibold'
                  : isDarkMode
                  ? 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200'
                  : 'hover:bg-zinc-100 text-zinc-600 hover:text-zinc-900'
              } ${collapsed ? 'justify-center px-0' : ''}`}
              title={item.label}
            >
              <span className={`flex-shrink-0 ${isActive ? 'text-indigo-600 dark:text-indigo-400' : ''}`}>
                {item.icon}
              </span>
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </div>

      {/* Footer User / MacBook hint */}
      {!collapsed && (
        <div className="p-4 border-t border-inherit text-[11px] text-zinc-400 flex items-center justify-between">
          <span>macOS Desktop App</span>
          <span className="px-2 py-0.5 bg-zinc-200 dark:bg-zinc-800 rounded font-mono text-[10px]">v2.4</span>
        </div>
      )}
    </aside>
  );
}
