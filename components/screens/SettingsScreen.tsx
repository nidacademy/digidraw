'use client';

import React, { useState } from 'react';
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import { Download, HardDrive, Info, Moon, Palette, Settings, Sun, Upload } from 'lucide-react';
import AppLogo from '@/components/AppLogo';
import CreditLinks from '@/components/CreditLinks';
import NidMark from '@/components/NidMark';
import { useAppearance } from '@/lib/appearance';
import { APP_VERSION, DEVELOPER } from '@/lib/credits';
import { Notice, PageHeader, Panel, ScreenShell, techStyles } from '@/components/screens/techUi';
import CustomizationSection from '@/components/screens/CustomizationSection';
import type { WhiteboardProject } from '@/types/whiteboard';
import { normalizeProjects } from '@/lib/legacyMigration';
import { saveFiles } from '@/lib/storage';
import { exportBackup } from '@/lib/boardExport';
import { normalizeDocuments, replaceAllDocuments, useDocuments } from '@/lib/documents';
import AiIntegrationSection from '@/components/screens/AiIntegrationSection';
import { UpdateCheckRow } from '@/components/UpdateNotice';

interface SettingsScreenProps {
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  projects: WhiteboardProject[];
  onRestoreProjects: (restored: WhiteboardProject[]) => void;
}

export default function SettingsScreen({ isDarkMode, onToggleDarkMode, projects, onRestoreProjects }: SettingsScreenProps) {
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const appearance = useAppearance();
  const { docs } = useDocuments();

  const flash = (ok: boolean, text: string) => {
    setStatus({ ok, text });
    setTimeout(() => setStatus(null), 4000);
  };

  const handleExport = async () => {
    setBusy(true);
    try {
      // Format: { version: 2, projects, files, documents } (see lib/boardExport.ts); old plain-array backups still restore.
      const n = await exportBackup(projects, undefined, true);
      flash(true, `Backup saved: ${projects.length} boards, ${docs.length} documents${n ? `, ${n} images` : ''}.`);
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
      // Backups from before Documents have no `documents`: the current ones are then kept.
      const hasDocs = !Array.isArray(parsed) && Array.isArray(parsed?.documents);
      const restoredDocs = hasDocs ? normalizeDocuments(parsed.documents) : [];
      if (!restored.length && !restoredDocs.length) {
        flash(false, 'This file is not a DigiDraw backup.');
        return;
      }
      const parts = [
        restored.length ? `your ${projects.length} boards with the ${restored.length} boards` : '',
        hasDocs ? `your ${docs.length} documents with the ${restoredDocs.length} documents` : '',
      ].filter(Boolean);
      if (!window.confirm(`Replace ${parts.join(', and ')} in this backup?`)) return;
      const files = !Array.isArray(parsed) && parsed?.files ? (Object.values(parsed.files) as BinaryFileData[]) : [];
      await saveFiles(files);
      if (restored.length) onRestoreProjects(restored);
      if (hasDocs) await replaceAllDocuments(restoredDocs);
      flash(
        true,
        `Restored ${restored.length} boards${hasDocs ? `, ${restoredDocs.length} documents` : ''}${files.length ? ` and ${files.length} images` : ''}.`,
      );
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
        title="Settings"
        subtitle="Appearance, customization, AI services and backups."
        stats={[
          { label: 'Theme', value: isDarkMode ? 'Dark' : 'Light' },
          { label: 'Boards', value: String(projects.length) },
        ]}
      />

      {status && <Notice ok={status.ok}>{status.text}</Notice>}

      <Panel isDarkMode={isDarkMode} title="Appearance" icon={<Palette className="w-3.5 h-3.5" />}>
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

      <CustomizationSection isDarkMode={isDarkMode} />

      <AiIntegrationSection isDarkMode={isDarkMode} />

      <Panel
        isDarkMode={isDarkMode}
        title="Backup"
        icon={<HardDrive className="w-3.5 h-3.5" />}
        description="Your boards and documents are saved in this browser only. Export a backup to keep them safe or move them to another computer; it includes their images."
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

      <Panel isDarkMode={isDarkMode} title="About" icon={<Info className="w-3.5 h-3.5" />}>
        <div className={`${t.inset} p-4 flex flex-wrap items-center justify-between gap-4`}>
          <div className="flex items-center gap-3 min-w-0">
            <AppLogo size={36} className="shrink-0" />
            <div className="min-w-0">
              <p className="font-bold text-sm truncate">
                {appearance.appName}
                {APP_VERSION && <span className={`ms-2 font-medium ${t.muted}`}>v{APP_VERSION}</span>}
              </p>
              <p className={`text-xs ${t.muted} flex flex-wrap items-center gap-x-1.5 gap-y-0.5`}>
                Developed by
                <NidMark size={16} className="shrink-0" />
                <span className="font-semibold">{DEVELOPER}</span>
                <span aria-hidden>·</span>© {new Date().getFullYear()} {DEVELOPER}. All rights reserved.
              </p>
            </div>
          </div>
          <CreditLinks isDarkMode={isDarkMode} />
        </div>
        <UpdateCheckRow isDarkMode={isDarkMode} />
      </Panel>
    </ScreenShell>
  );
}
