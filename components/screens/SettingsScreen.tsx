'use client';

import React, { useState } from 'react';
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import { Download, HardDrive, Moon, Palette, Settings, Sun, Upload } from 'lucide-react';
import { Notice, PageHeader, Panel, ScreenShell, techStyles } from '@/components/screens/techUi';
import CustomizationSection from '@/components/screens/CustomizationSection';
import type { WhiteboardProject } from '@/types/whiteboard';
import { normalizeProjects } from '@/lib/legacyMigration';
import { saveFiles } from '@/lib/storage';
import { exportBackup } from '@/lib/boardExport';
import AiIntegrationSection from '@/components/screens/AiIntegrationSection';

interface SettingsScreenProps {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  projects: WhiteboardProject[];
  onRestoreProjects: (restored: WhiteboardProject[]) => void;
}

export default function SettingsScreen({ isDarkMode, onToggleDarkMode, projects, onRestoreProjects }: SettingsScreenProps) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const flash = (ok: boolean, text: string) => {
    setStatus({ ok, text });
    setTimeout(() => setStatus(null), 4000);
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      // Format: { version: 2, projects, files } (see lib/boardExport.ts); old plain-array backups still restore.
      const n = await exportBackup(projects);
      flash(true, `Backup saved: ${projects.length} boards${n ? `, ${n} images` : ''}.`);
    } catch (e) {
      console.error('Backup export failed:', e);
      flash(false, 'Could not create the backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const parsed = JSON.parse(await file.text());
      const rawProjects = Array.isArray(parsed) ? parsed : parsed?.projects;
      const restored = Array.isArray(rawProjects) ? normalizeProjects(rawProjects) : [];
      if (!restored.length) {
        flash(false, 'This file is not a Skairo backup.');
        return;
      }
      if (!window.confirm(`Replace your ${projects.length} boards with the ${restored.length} boards in this backup?`)) return;
      const files = !Array.isArray(parsed) && parsed?.files ? (Object.values(parsed.files) as BinaryFileData[]) : [];
      await saveFiles(files);
      onRestoreProjects(restored);
      flash(true, `Restored ${restored.length} boards${files.length ? ` and ${files.length} images` : ''}.`);
    } catch (err) {
      console.error('Backup restore failed:', err);
      flash(false, 'Could not read this backup file.');
    } finally {
      setBusy(false);
    }
  };

  const t = techStyles(isDarkMode);

  return (
    <ScreenShell isDarkMode={isDarkMode} narrow>
      <PageHeader
        isDarkMode={isDarkMode}
        icon={<Settings className="w-5 h-5" />}
        path="~/skairo/settings"
        status="local · this browser"
        eyebrow="config"
        title="Settings"
        subtitle="Appearance, customization, AI services and backups."
        stats={[
          { label: 'theme', value: isDarkMode ? 'dark' : 'light' },
          { label: 'boards', value: String(projects.length).padStart(2, '0') },
        ]}
      />

      {status && <Notice ok={status.ok}>{status.text}</Notice>}

      <Panel isDarkMode={isDarkMode} index="01" title="Appearance" icon={<Palette className="w-3.5 h-3.5" />}>
        <div className={`${t.inset} p-4 flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <p className="font-bold text-sm">Theme</p>
            <p className={`text-xs ${t.muted}`}>Applies to the dashboard and the editor.</p>
          </div>
          <button onClick={onToggleDarkMode} className={t.secondaryBtn}>
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            {isDarkMode ? 'Switch to light' : 'Switch to dark'}
          </button>
        </div>
      </Panel>

      <CustomizationSection isDarkMode={isDarkMode} index="02" />

      <AiIntegrationSection isDarkMode={isDarkMode} />

      <Panel
        isDarkMode={isDarkMode}
        index="04"
        title="Backup"
        icon={<HardDrive className="w-3.5 h-3.5" />}
        description="Your boards are saved in this browser only. Export a backup to keep them safe or move them to another computer; it includes the images on your boards."
      >
        <div className="flex flex-wrap gap-3">
          <button onClick={handleExport} disabled={busy} className={t.primaryBtn}>
            <Download className="w-4 h-4" />
            Export backup
          </button>
          <label className={`${t.secondaryBtn} cursor-pointer ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
            <Upload className="w-4 h-4" />
            Restore backup
            <input type="file" accept=".json,application/json" onChange={handleImport} className="hidden" />
          </label>
        </div>
      </Panel>
    </ScreenShell>
  );
}
