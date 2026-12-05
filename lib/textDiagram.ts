/**
 * Documents' "Turn into a diagram" (browser only): selected text drawn as a
 * diagram by the AI, through the same route and composer as the board's AI
 * Diagram, in the clean DigiDraw look. The model may only use the text's own
 * ideas (`fromText` in lib/aiOptions.ts); `layout` asks for one kind of diagram.
 */
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { sanitizeComposition, type LayoutId } from '@/lib/composition';
import { composeDiagram, loadTemplateFonts } from '@/lib/composer';
import { getVisualTemplate, withSlides } from '@/lib/visualTemplates';
import { isRtl } from '@/lib/aiOptions';
import { loadAiSettings, needsKey, textProviderChain } from '@/lib/aiSettings';
import { getTextProvider } from '@/lib/aiProviders';

export interface DiagramKind {
  id: LayoutId | 'auto';
  label: string;
  hint: string;
}

/** The kinds offered on the selection bar. */
export const DIAGRAM_KINDS: DiagramKind[] = [
  { id: 'auto', label: 'Best fit', hint: 'AI picks the kind of diagram' },
  { id: 'flow', label: 'Flowchart', hint: 'Steps in order, with arrows' },
  { id: 'mindmap', label: 'Mind map', hint: 'Main idea in the middle, branches around it' },
  { id: 'timeline', label: 'Timeline', hint: 'Events or stages in time order' },
  { id: 'cycle', label: 'Cycle', hint: 'Stages that loop back to the start' },
  { id: 'tree', label: 'Tree', hint: 'A hierarchy: the whole and its parts' },
  { id: 'cards', label: 'Cards', hint: 'One box per idea' },
  { id: 'compare', label: 'Compare', hint: 'Things side by side' },
];

const MAX_TEXT = 4000;

export async function textToDiagram(text: string, kind: DiagramKind['id'], signal?: AbortSignal): Promise<ExcalidrawElement[]> {
  const ai = loadAiSettings();
  if (needsKey(ai)) throw new Error(`Add your ${getTextProvider(ai.textProvider).name} key in Settings → AI integration.`);
  const template = withSlides(getVisualTemplate('skairo'), false);
  const res = await fetch('/api/ai/diagram', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      prompt: text.slice(0, MAX_TEXT),
      template: template.id,
      slides: false,
      language: 'auto',
      length: 'short',
      fromText: true,
      layout: kind === 'auto' ? undefined : kind,
      providers: textProviderChain(ai),
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);

  const composition = sanitizeComposition(data);
  // The kind asked for wins over what the model chose (the layouts fall back
  // sensibly when the content doesn't fit, e.g. compare without parents → cards).
  if (kind !== 'auto') composition.sections = composition.sections.map(s => ({ ...s, layout: kind }));
  // A diagram inside a page needs no kicker, subtitle or takeaway.
  composition.kicker = undefined;
  composition.subtitle = undefined;
  composition.takeaway = undefined;

  await loadTemplateFonts(template, `${composition.title ?? ''} ${text.slice(0, 80)}`);
  const elements = composeDiagram(composition, template, isRtl('auto', text));
  if (!elements.length) throw new Error('Nothing could be drawn from this text. Try selecting more of it.');
  return elements;
}
