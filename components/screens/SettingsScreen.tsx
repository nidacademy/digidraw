'use client';

import React, { useState } from 'react';
import { Settings, Moon, Sun, Download, Upload, Shield, Command, RefreshCw } from 'lucide-react';
import { WhiteboardProject } from '@/types/whiteboard';
import { normalizeProjects } from '@/lib/legacyMigration';

interface SettingsScreenProps {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  projects: WhiteboardProject[];
  onRestoreProjects: (restored: WhiteboardProject[]) => void;
  isDarkModePreference: boolean;
}

export default function SettingsScreen({
  isDarkMode,
  onToggleDarkMode,
  projects,
  onRestoreProjects,
}: SettingsScreenProps) {
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const handleExportBackup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(projects, null, 2)], { type: 'application/json' }));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", url);
    downloadAnchor.setAttribute("download", `archdraw-backup-${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupStatus('Backup exported successfully!');
    setTimeout(() => setBackupStatus(null), 3000);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], "UTF-8");
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          const restored = Array.isArray(parsed) ? normalizeProjects(parsed) : [];
          if (restored.length > 0) {
            onRestoreProjects(restored);
            setBackupStatus('Backup restored successfully!');
            setTimeout(() => setBackupStatus(null), 3000);
          } else {
            alert('Invalid backup file format.');
          }
        } catch (err) {
          alert('Failed to parse backup JSON file.');
        }
      };
    }
  };

  return (
    <div className={`flex-1 h-screen overflow-y-auto p-8 select-none ${
      isDarkMode ? 'bg-zinc-950 text-zinc-100' : 'bg-zinc-50/50 text-zinc-900'
    }`}>
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-800 text-white flex items-center justify-center shadow-md">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Settings & Preferences</h1>
            <p className="text-xs text-zinc-400">Manage appearance, local storage backups, and app preferences</p>
          </div>
        </div>

        {backupStatus && (
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 rounded-xl text-xs font-semibold">
            {backupStatus}
          </div>
        )}

        <div className="space-y-6">
          {/* Appearance */}
          <div className={`p-6 rounded-2xl border ${
            isDarkMode ? 'bg-zinc-900/90 border-zinc-800' : 'bg-white border-zinc-200'
          }`}>
            <h2 className="text-base font-bold mb-4 flex items-center space-x-2">
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Appearance & Theme</span>
            </h2>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm">Dark Mode</p>
                <p className="text-xs text-zinc-400">Optimized for MacBook OLED & Retina screens</p>
              </div>
              <button
                onClick={onToggleDarkMode}
                className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  isDarkMode 
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                    : 'bg-zinc-100 border-zinc-300 text-zinc-800'
                }`}
              >
                {isDarkMode ? 'Dark Theme Active' : 'Light Theme Active'}
              </button>
            </div>
          </div>

          {/* Local Storage & Backup */}
          <div className={`p-6 rounded-2xl border ${
            isDarkMode ? 'bg-zinc-900/90 border-zinc-800' : 'bg-white border-zinc-200'
          }`}>
            <h2 className="text-base font-bold mb-4 flex items-center space-x-2">
              <Shield className="w-4 h-4 text-indigo-500" />
              <span>Local Storage & Backup</span>
            </h2>

            <p className="text-xs text-zinc-400 mb-6">
              ArchDraw Studio stores all your whiteboards locally in your browser storage. You can backup your projects or restore from a previous JSON export.
            </p>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={handleExportBackup}
                className="flex items-center space-x-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold shadow transition-all"
              >
                <Download className="w-4 h-4" />
                <span>Export Full Backup (.json)</span>
              </button>

              <label className="flex items-center space-x-2 px-4 py-2.5 border border-zinc-300 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-xl text-xs font-semibold cursor-pointer transition-all">
                <Upload className="w-4 h-4 text-zinc-400" />
                <span>Restore Backup</span>
                <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
              </label>
            </div>
          </div>

          {/* App Info */}
          <div className={`p-6 rounded-2xl border ${
            isDarkMode ? 'bg-zinc-900/90 border-zinc-800' : 'bg-white border-zinc-200'
          }`}>
            <h2 className="text-base font-bold mb-2">ArchDraw Studio v2.4</h2>
            <p className="text-xs text-zinc-400">
              Professional virtual whiteboard designed for system architecture and technical communication. Ready for macOS desktop packaging via Claude Code.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
