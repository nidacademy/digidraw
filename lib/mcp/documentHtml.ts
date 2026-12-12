/**
 * Documents as HTML for Claude (lib/mcp/tools.ts), and HTML back into the
 * Tiptap JSON the Documents screen stores.
 *
 * The schema matches components/DocumentEditor.tsx (same extensions and
 * options), with a stand-in for its React drawing node. Pictures stored inline
 * as data URLs and drawings (their shapes and PNG) are too big to send, so
 * reading replaces them with references (`src="digidraw-image:3"`,
 * `<figure data-type="drawing" data-ref="1">`) and writing puts the originals
 * back where Claude kept a reference.
 */
import { generateHTML, generateJSON, mergeAttributes, Node, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import TextAlign from '@tiptap/extension-text-align';
import Highlight from '@tiptap/extension-highlight';
import Image from '@tiptap/extension-image';
import { TableKit } from '@tiptap/extension-table';
import { PREVIEW_CHARS } from '@/lib/documents';

/** The document editor's drawing node, without its React view. `ref` exists only in what Claude reads and writes. */
const DrawingRef = Node.create({
  name: 'drawing',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      src: { default: null },
      elements: { default: [], rendered: false },
      title: { default: 'Drawing' },
      width: { default: null, rendered: false },
      ref: {
        default: null,
        parseHTML: el => el.getAttribute('data-ref'),
        renderHTML: attrs => (attrs.ref === null ? {} : { 'data-ref': attrs.ref }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'figure[data-type="drawing"]', getAttrs: el => ({ src: (el as HTMLElement).querySelector('img')?.getAttribute('src') ?? null }) }];
  },
  renderHTML({ HTMLAttributes, node }) {
    return [
      'figure',
      mergeAttributes({ 'data-type': 'drawing', 'data-ref': HTMLAttributes['data-ref'] }),
      ['img', { src: node.attrs.src ?? '', alt: node.attrs.title }],
    ];
  },
});

const EXTENSIONS = [
  StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Highlight,
  Image.configure({ allowBase64: true }),
  TableKit.configure({ table: { resizable: false } }),
  DrawingRef,
];

const IMAGE_REF = 'digidraw-image:';

/** Copies of the nodes, so the stored content is never changed in place. */
function mapNodes(node: JSONContent, fn: (n: JSONContent) => JSONContent): JSONContent {
  const next = fn({ ...node, attrs: node.attrs ? { ...node.attrs } : node.attrs });
  return next.content ? { ...next, content: next.content.map(c => mapNodes(c, fn)) } : next;
}

/** The big parts of a document in reading order: inline pictures (data URLs) and drawings. */
function heavyParts(doc: JSONContent) {
  const images: string[] = [];
  const drawings: JSONContent[] = [];
  mapNodes(doc, n => {
    if (n.type === 'image' && typeof n.attrs?.src === 'string' && n.attrs.src.startsWith('data:')) images.push(n.attrs.src);
    if (n.type === 'drawing') drawings.push(n);
    return n;
  });
  return { images, drawings };
}

export function documentToHtml(doc: JSONContent): string {
  let image = 0;
  let drawing = 0;
  const light = mapNodes(doc, n => {
    if (n.type === 'image' && typeof n.attrs?.src === 'string' && n.attrs.src.startsWith('data:')) {
      return { ...n, attrs: { ...n.attrs, src: `${IMAGE_REF}${image++}` } };
    }
    if (n.type === 'drawing') return { ...n, attrs: { ...n.attrs, src: null, elements: [], ref: String(drawing++) } };
    return n;
  });
  return generateHTML(light, EXTENSIONS);
}

/** HTML from Claude as Tiptap JSON; references to `previous`'s pictures and drawings get the originals back. */
export function htmlToDocument(html: string, previous?: JSONContent): JSONContent {
  const parsed = generateJSON(html, EXTENSIONS) as JSONContent;
  const { images, drawings } = previous ? heavyParts(previous) : { images: [], drawings: [] };
  const doc = mapNodes(parsed, n => {
    if (n.type === 'image' && typeof n.attrs?.src === 'string' && n.attrs.src.startsWith(IMAGE_REF)) {
      const original = images[Number(n.attrs.src.slice(IMAGE_REF.length))];
      return original ? { ...n, attrs: { ...n.attrs, src: original } } : { type: 'paragraph' };
    }
    if (n.type === 'drawing') {
      const original = n.attrs?.ref != null ? drawings[Number(n.attrs.ref)] : undefined;
      if (original) return { ...original, attrs: { ...original.attrs } };
      // A new drawing can't be made from HTML: keep its picture as a plain image.
      return n.attrs?.src ? { type: 'image', attrs: { src: n.attrs.src, alt: n.attrs.title ?? null } } : { type: 'paragraph' };
    }
    return n;
  });
  if (!doc.content?.length) doc.content = [{ type: 'paragraph' }];
  return doc;
}

/** The preview and word count the documents list shows, as the editor computes them. */
export function documentStats(doc: JSONContent): { preview: string; words: number } {
  const parts: string[] = [];
  const walk = (n: JSONContent) => {
    if (n.type === 'text' && n.text) parts.push(n.text);
    n.content?.forEach(walk);
    if (n.content && n.type !== 'text') parts.push(' ');
  };
  walk(doc);
  const text = parts.join('').replace(/\s+/g, ' ').trim();
  return { preview: text.slice(0, PREVIEW_CHARS), words: text ? text.split(' ').length : 0 };
}
