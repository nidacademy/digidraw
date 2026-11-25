/**
 * Puts pictures into the `visual` placeholders of a composed diagram
 * (browser only). The composer tags each placeholder rectangle with
 * `customData.aiVisual = <node id>`; this asks /api/ai/image for one picture
 * per placeholder and draws it inside the rectangle, in place of its label.
 */
import { convertToExcalidrawElements } from '@excalidraw/excalidraw';
import type { ExcalidrawElement, FileId } from '@excalidraw/excalidraw/element/types';
import type { BinaryFileData, DataURL } from '@excalidraw/excalidraw/types';
import type { CompNode, Composition } from '@/lib/composition';
import type { ProviderRequest } from '@/lib/aiProviders';

/** Pictures per board: each one costs a request (and credits on generators). */
const MAX_PICTURES = 6;

type El = ExcalidrawElement;

const randomId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, '');

async function naturalSize(dataURL: string): Promise<{ w: number; h: number }> {
  const img = new Image();
  img.src = dataURL;
  await img.decode();
  return { w: img.naturalWidth || 1, h: img.naturalHeight || 1 };
}

interface Picture {
  dataURL: string;
  mimeType: string;
  credit?: string;
}

async function fetchPicture(providers: ProviderRequest[], node: CompNode): Promise<Picture> {
  const subject = node.image || node.label;
  const res = await fetch('/api/ai/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      providers,
      query: subject,
      prompt: `${subject}${node.detail ? `. ${node.detail}` : ''}. Clear, simple picture for a whiteboard lesson, no text or letters in the image.`,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || typeof data.dataURL !== 'string') throw new Error(data.error || 'Could not get the picture.');
  return data as Picture;
}

export interface FilledDiagram {
  elements: El[];
  files: BinaryFileData[];
  /** Placeholders that kept their label because the picture failed. */
  failed: number;
  /** First error message, for the dialog. */
  error?: string;
}

/** `providers`: the picture services to try in order (auto switch). */
export async function fillVisuals(elements: El[], composition: Composition, providers: ProviderRequest[]): Promise<FilledDiagram> {
  const nodes = new Map(composition.sections.flatMap(s => s.nodes).map(n => [n.id, n]));
  const slots = elements
    .filter(e => typeof e.customData?.aiVisual === 'string' && nodes.has(e.customData.aiVisual as string))
    .slice(0, MAX_PICTURES);
  if (!slots.length) return { elements, files: [], failed: 0 };

  const results = await Promise.allSettled(slots.map(rect => fetchPicture(providers, nodes.get(rect.customData!.aiVisual as string)!)));

  const files: BinaryFileData[] = [];
  const replaced = new Map<string, El>(); // rect id → updated rect
  const added = new Map<string, El>(); // rect id → image drawn on it
  const dropped = new Set<string>(); // labels hidden behind a picture
  let error: string | undefined;

  for (let i = 0; i < slots.length; i++) {
    const rect = slots[i];
    const r = results[i];
    if (r.status === 'rejected') {
      error ??= r.reason instanceof Error ? r.reason.message : String(r.reason);
      continue;
    }
    let size: { w: number; h: number };
    try {
      size = await naturalSize(r.value.dataURL);
    } catch {
      error ??= 'A picture could not be read.';
      continue;
    }
    // Fit inside the box, keeping the picture's proportions.
    const pad = Math.min(rect.width, rect.height) * 0.05;
    const boxW = rect.width - 2 * pad;
    const boxH = rect.height - 2 * pad;
    const scale = Math.min(boxW / size.w, boxH / size.h);
    const w = size.w * scale;
    const h = size.h * scale;
    const fileId = randomId() as FileId;
    files.push({ id: fileId, dataURL: r.value.dataURL as DataURL, mimeType: r.value.mimeType as BinaryFileData['mimeType'], created: Date.now() });

    // Picture and frame move together.
    const group = randomId();
    const [image] = convertToExcalidrawElements([
      {
        type: 'image',
        fileId,
        x: rect.x + (rect.width - w) / 2,
        y: rect.y + (rect.height - h) / 2,
        width: w,
        height: h,
        status: 'saved',
        groupIds: [...rect.groupIds, group],
        ...(r.value.credit ? { customData: { credit: r.value.credit } } : {}),
      },
    ]);
    const labelIds = (rect.boundElements ?? []).filter(b => b.type === 'text').map(b => b.id);
    labelIds.forEach(id => dropped.add(id));
    replaced.set(rect.id, {
      ...rect,
      groupIds: [...rect.groupIds, group],
      boundElements: (rect.boundElements ?? []).filter(b => b.type !== 'text'),
    } as El);
    added.set(rect.id, image);
  }

  const out: El[] = [];
  for (const el of elements) {
    if (dropped.has(el.id)) continue;
    out.push(replaced.get(el.id) ?? el);
    const image = added.get(el.id);
    if (image) out.push(image);
  }
  return { elements: out, files, failed: slots.length - added.size, error };
}
