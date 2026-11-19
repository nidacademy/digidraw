/**
 * Download boards as files. Images live in IndexedDB, so they are read from
 * there and embedded under `files` (keyed by Excalidraw file id).
 *
 *  - One board: a standard `.excalidraw` file (opens in excalidraw.com and any Excalidraw app).
 *  - Several boards: an ArchDraw backup `{ version: 2, projects, files }`, which
 *    Settings → Restore backup reads back.
 */
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import type { WhiteboardProject } from '@/types/whiteboard';
import { loadFiles } from '@/lib/storage';

export interface BackupFile {
  version: 2;
  exportedAt: string;
  projects: WhiteboardProject[];
  files: Record<string, BinaryFileData>;
}

const imageIds = (projects: WhiteboardProject[]) => [
  ...new Set(projects.flatMap(p => p.elements.flatMap(el => (el.type === 'image' && el.fileId ? [el.fileId as string] : [])))),
];

const today = () => new Date().toISOString().split('T')[0];

/** Keep the title readable (Arabic included) but safe as a file name. */
const fileName = (title: string) =>
  title
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'board';

function download(data: unknown, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** All the given boards in one backup file. Returns how many images were included. */
export async function exportBackup(projects: WhiteboardProject[], name = `archdraw-backup-${today()}.json`): Promise<number> {
  const files = await loadFiles(imageIds(projects));
  const backup: BackupFile = { version: 2, exportedAt: new Date().toISOString(), projects, files };
  download(backup, name, 'application/json');
  return Object.keys(files).length;
}

/** One board as a `.excalidraw` file. */
export async function exportBoard(project: WhiteboardProject): Promise<void> {
  const files = await loadFiles(imageIds([project]));
  const scene = {
    type: 'excalidraw',
    version: 2,
    source: typeof location !== 'undefined' ? location.origin : 'archdraw',
    elements: project.elements,
    appState: {
      viewBackgroundColor: project.appState?.viewBackgroundColor ?? '#ffffff',
      gridSize: 20,
    },
    files,
  };
  download(scene, `${fileName(project.title)}.excalidraw`, 'application/vnd.excalidraw+json');
}
