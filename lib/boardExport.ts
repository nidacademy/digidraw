/**
 * Download boards as files. Images live in IndexedDB, so they are read from
 * there and embedded under `files` (keyed by Excalidraw file id).
 *
 *  - One board: a `.digidraw` file. Inside it is the standard scene JSON of the
 *    drawing engine (`type: 'excalidraw'`), so DigiDraw's Open (`openBoardFile`)
 *    reads it back, and also reads the older `.excalidraw` downloads.
 *  - Several boards: a DigiDraw backup `{ version: 2, projects, files }`, which
 *    Settings → Restore backup reads back. The full backup from Settings also
 *    carries `documents` (lib/documents.ts); older builds ignore the field.
 */
import type { BinaryFileData } from '@excalidraw/excalidraw/types';
import type { WhiteboardProject } from '@/types/whiteboard';
import { loadFiles } from '@/lib/storage';
import { drawingFileIds, exportAllDocuments, type DigiDrawDocument } from '@/lib/documents';

export interface BackupFile {
  version: 2;
  exportedAt: string;
  projects: WhiteboardProject[];
  files: Record<string, BinaryFileData>;
  /** Settings' full backup only. */
  documents?: DigiDrawDocument[];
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

/**
 * All the given boards in one backup file, plus every document when
 * `withDocuments` is set. Returns how many images were included.
 */
export async function exportBackup(
  projects: WhiteboardProject[],
  name = `digidraw-backup-${today()}.json`,
  withDocuments = false,
): Promise<number> {
  const files = await loadFiles(imageIds(projects));
  const backup: BackupFile = { version: 2, exportedAt: new Date().toISOString(), projects, files };
  if (withDocuments) {
    backup.documents = await exportAllDocuments();
    // Pictures inside the documents' drawings.
    const more = await loadFiles([...new Set(backup.documents.flatMap(d => drawingFileIds(d.content)))].filter(id => !files[id]));
    Object.assign(files, more);
  }
  download(backup, name, 'application/json');
  return Object.keys(files).length;
}

/** File extension of a downloaded board. */
export const BOARD_EXT = '.digidraw';
/** What DigiDraw's Open accepts: its own files, older `.excalidraw` downloads and plain scene JSON. */
export const BOARD_ACCEPT = '.digidraw,.excalidraw,.json,application/json';

/** Downloads a scene (elements + images) as `<title>.digidraw`. */
export function downloadScene(
  title: string,
  elements: readonly unknown[],
  files: Record<string, BinaryFileData>,
  viewBackgroundColor = '#ffffff',
): void {
  const scene = {
    // The engine's scene format: the loader checks this value, so it stays.
    type: 'excalidraw',
    version: 2,
    source: typeof location !== 'undefined' ? location.origin : 'digidraw',
    elements,
    appState: { viewBackgroundColor, gridSize: 20 },
    files,
  };
  download(scene, `${fileName(title)}${BOARD_EXT}`, 'application/json');
}

/** One saved board as a `.digidraw` file (My Whiteboards). */
export async function exportBoard(project: WhiteboardProject): Promise<void> {
  const files = await loadFiles(imageIds([project]));
  downloadScene(project.title, project.elements, files, project.appState?.viewBackgroundColor ?? '#ffffff');
}
