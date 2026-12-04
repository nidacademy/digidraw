/**
 * A document as a real Word file (.docx, browser only), built from the editor's
 * Tiptap JSON with the `docx` library: headings, paragraphs with their
 * alignment, bold / italic / underline / strike / code / highlight / links,
 * bullet, numbered and task lists, quotes, code blocks, rules, tables, pictures
 * and drawings (their rendered PNG). A paragraph with Arabic text is set right
 * to left, so Word, Google Docs and Pages show it the right way round.
 * The library is loaded only when a file is made.
 */
import type { JSONContent } from '@tiptap/react';

type Docx = typeof import('docx');
type Child = import('docx').Paragraph | import('docx').Table;
type Run = import('docx').ParagraphChild;

const ARABIC = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
/** A4 with 1-inch margins leaves 6.27 in; pictures are sized in pixels at 96 dpi. */
const MAX_IMAGE_W = 600;

const textOf = (n: JSONContent): string => (n.type === 'text' ? (n.text ?? '') : (n.content ?? []).map(textOf).join(''));
const isRtl = (n: JSONContent) => {
  const t = textOf(n);
  const strong = t.replace(/[^\p{L}]/gu, '');
  // Mostly Arabic letters: right to left (an English word inside stays as it is).
  return !!strong && [...strong].filter(ch => ARABIC.test(ch)).length >= strong.length / 2;
};

/** Picture bytes, type and size from a data URL (or any URL the page can fetch). */
async function loadImage(src: string): Promise<{ data: Uint8Array; type: 'png' | 'jpg' | 'gif' | 'bmp'; w: number; h: number } | null> {
  try {
    const blob = await (await fetch(src)).blob();
    const data = new Uint8Array(await blob.arrayBuffer());
    const kind = blob.type.includes('png') ? 'png' : blob.type.includes('gif') ? 'gif' : blob.type.includes('bmp') ? 'bmp' : 'jpg';
    const size = await new Promise<{ w: number; h: number }>(resolve => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 400, h: img.naturalHeight || 300 });
      img.onerror = () => resolve({ w: 400, h: 300 });
      img.src = src;
    });
    // WebP and SVG are not Word picture types: redraw them as PNG.
    if (/webp|svg/.test(blob.type)) {
      const canvas = document.createElement('canvas');
      canvas.width = size.w;
      canvas.height = size.h;
      const img = new Image();
      await new Promise(r => ((img.onload = r), (img.onerror = r), (img.src = src)));
      canvas.getContext('2d')?.drawImage(img, 0, 0);
      const png = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/png'));
      if (!png) return null;
      return { data: new Uint8Array(await png.arrayBuffer()), type: 'png', ...size };
    }
    return { data, type: kind, ...size };
  } catch {
    return null;
  }
}

class Builder {
  /** Numbered lists restart at 1: each list gets its own instance. */
  private listInstance = 0;
  constructor(private d: Docx) {}

  runs(nodes: JSONContent[] | undefined, rtl: boolean, base: { font?: string; size?: number } = {}): Run[] {
    const d = this.d;
    const out: Run[] = [];
    for (const n of nodes ?? []) {
      if (n.type === 'hardBreak') {
        out.push(new d.TextRun({ text: '', break: 1 }));
        continue;
      }
      if (n.type !== 'text' || !n.text) continue;
      const marks = new Map((n.marks ?? []).map(m => [m.type, m.attrs ?? {}]));
      const code = marks.has('code');
      const run = {
        text: n.text,
        bold: marks.has('bold') || undefined,
        italics: marks.has('italic') || undefined,
        underline: marks.has('underline') ? {} : undefined,
        strike: marks.has('strike') || undefined,
        highlight: marks.has('highlight') ? ('yellow' as const) : undefined,
        rightToLeft: rtl && ARABIC.test(n.text) ? true : undefined,
        font: code ? 'Courier New' : base.font,
        size: base.size,
        shading: code ? { type: d.ShadingType.CLEAR, fill: 'F3F4F7', color: 'auto' } : undefined,
      };
      const href = marks.get('link')?.href;
      if (typeof href === 'string' && href) {
        out.push(new d.ExternalHyperlink({ link: href, children: [new d.TextRun({ ...run, style: 'Hyperlink' })] }));
      } else out.push(new d.TextRun(run));
    }
    return out;
  }

  private align(n: JSONContent, rtl: boolean) {
    const a = n.attrs?.textAlign as string | undefined;
    const { AlignmentType: A } = this.d;
    if (a === 'center') return A.CENTER;
    if (a === 'justify') return A.JUSTIFIED;
    if (a === 'right') return rtl ? A.START : A.RIGHT;
    if (a === 'left') return rtl ? A.END : A.LEFT;
    return undefined;
  }

  paragraph(n: JSONContent, extra: Partial<import('docx').IParagraphOptions> = {}, base: { font?: string; size?: number } = {}) {
    const rtl = isRtl(n);
    return new this.d.Paragraph({
      children: this.runs(n.content, rtl, base),
      bidirectional: rtl || undefined,
      alignment: this.align(n, rtl),
      ...extra,
    });
  }

  async image(src: string | null | undefined, maxW = MAX_IMAGE_W): Promise<Child | null> {
    if (!src) return null;
    const img = await loadImage(src);
    if (!img) return null;
    const scale = Math.min(1, maxW / img.w);
    return new this.d.Paragraph({
      alignment: this.d.AlignmentType.CENTER,
      spacing: { before: 120, after: 120 },
      children: [new this.d.ImageRun({ type: img.type, data: img.data, transformation: { width: Math.round(img.w * scale), height: Math.round(img.h * scale) } })],
    });
  }

  async list(n: JSONContent, level: number, kind: 'bullet' | 'number' | 'task', out: Child[]) {
    const instance = kind === 'number' ? ++this.listInstance : 0;
    for (const item of n.content ?? []) {
      let first = true;
      for (const child of item.content ?? []) {
        if (child.type === 'bulletList' || child.type === 'orderedList' || child.type === 'taskList') {
          await this.list(child, level + 1, child.type === 'orderedList' ? 'number' : child.type === 'taskList' ? 'task' : 'bullet', out);
          continue;
        }
        if (child.type !== 'paragraph' && child.type !== 'heading') {
          out.push(...(await this.block(child)));
          continue;
        }
        if (kind === 'task') {
          const box = item.attrs?.checked ? '☑ ' : '☐ ';
          const p = { ...child, content: first ? [{ type: 'text', text: box }, ...(child.content ?? [])] : child.content };
          out.push(this.paragraph(p, { indent: { start: 360 * (level + 1) } }));
        } else {
          out.push(
            this.paragraph(child, first ? { numbering: { reference: kind === 'number' ? 'numbers' : 'bullets', level: Math.min(level, 8), instance } } : { indent: { start: 720 * (level + 1) } }),
          );
        }
        first = false;
      }
    }
  }

  async table(n: JSONContent): Promise<Child> {
    const d = this.d;
    const rows = await Promise.all(
      (n.content ?? []).map(
        async row =>
          new d.TableRow({
            tableHeader: row.content?.some(c => c.type === 'tableHeader') || undefined,
            children: await Promise.all(
              (row.content ?? []).map(async cell => {
                const kids: Child[] = [];
                for (const b of cell.content ?? []) kids.push(...(await this.block(b)));
                const header = cell.type === 'tableHeader';
                return new d.TableCell({
                  children: (kids.length ? kids : [new d.Paragraph('')]) as (import('docx').Paragraph | import('docx').Table)[],
                  columnSpan: (cell.attrs?.colspan as number) > 1 ? (cell.attrs?.colspan as number) : undefined,
                  rowSpan: (cell.attrs?.rowspan as number) > 1 ? (cell.attrs?.rowspan as number) : undefined,
                  shading: header ? { type: d.ShadingType.CLEAR, fill: 'F3F4F7', color: 'auto' } : undefined,
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                });
              }),
            ),
          }),
      ),
    );
    return new d.Table({ rows, width: { size: 100, type: d.WidthType.PERCENTAGE }, visuallyRightToLeft: isRtl(n) || undefined });
  }

  async block(n: JSONContent): Promise<Child[]> {
    const d = this.d;
    switch (n.type) {
      case 'paragraph':
        return [this.paragraph(n, { spacing: { after: 120 } })];
      case 'heading': {
        const level = Math.min(3, Math.max(1, (n.attrs?.level as number) ?? 1));
        const heading = [d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3][level - 1];
        return [this.paragraph(n, { heading })];
      }
      case 'bulletList':
      case 'orderedList':
      case 'taskList': {
        const out: Child[] = [];
        await this.list(n, 0, n.type === 'orderedList' ? 'number' : n.type === 'taskList' ? 'task' : 'bullet', out);
        return out;
      }
      case 'blockquote': {
        const out: Child[] = [];
        for (const b of n.content ?? []) {
          if (b.type === 'paragraph') {
            out.push(
              this.paragraph(b, {
                indent: { start: 360 },
                border: { left: { style: d.BorderStyle.SINGLE, size: 18, color: '4C6EF5', space: 10 } },
                spacing: { after: 80 },
              }),
            );
          } else out.push(...(await this.block(b)));
        }
        return out;
      }
      case 'codeBlock':
        return textOf(n)
          .split('\n')
          .map(
            line =>
              new d.Paragraph({
                children: [new d.TextRun({ text: line || ' ', font: 'Courier New', size: 19 })],
                shading: { type: d.ShadingType.CLEAR, fill: 'F3F4F7', color: 'auto' },
                spacing: { after: 0 },
              }),
          );
      case 'horizontalRule':
        return [new d.Paragraph({ border: { bottom: { style: d.BorderStyle.SINGLE, size: 6, color: 'E2E4EB', space: 1 } }, spacing: { after: 200 } })];
      case 'image': {
        const p = await this.image(n.attrs?.src as string);
        return p ? [p] : [];
      }
      case 'drawing': {
        const w = (n.attrs?.width as number | null) ?? MAX_IMAGE_W;
        const p = await this.image(n.attrs?.src as string, Math.min(MAX_IMAGE_W, w));
        return p ? [p] : [];
      }
      case 'table':
        return [await this.table(n)];
      default:
        // Unknown blocks: keep their text.
        return n.content?.length ? [this.paragraph({ type: 'paragraph', content: [{ type: 'text', text: textOf(n) }] })] : [];
    }
  }
}

/** The document as a .docx file. */
export async function documentToDocx(title: string, json: JSONContent): Promise<Blob> {
  const d = await import('docx');
  const b = new Builder(d);
  const children: Child[] = [];
  if (title.trim()) {
    const rtl = ARABIC.test(title);
    children.push(new d.Paragraph({ heading: d.HeadingLevel.TITLE, bidirectional: rtl || undefined, children: [new d.TextRun({ text: title, rightToLeft: rtl || undefined })] }));
  }
  for (const n of json.content ?? []) children.push(...(await b.block(n)));

  const bulletLevels = Array.from({ length: 9 }, (_, level) => ({
    level,
    format: d.LevelFormat.BULLET,
    text: ['•', '◦', '▪'][level % 3],
    alignment: d.AlignmentType.START,
    style: { paragraph: { indent: { start: 720 * (level + 1), hanging: 360 } } },
  }));
  const numberLevels = Array.from({ length: 9 }, (_, level) => ({
    level,
    format: [d.LevelFormat.DECIMAL, d.LevelFormat.LOWER_LETTER, d.LevelFormat.LOWER_ROMAN][level % 3],
    text: `%${level + 1}.`,
    alignment: d.AlignmentType.START,
    style: { paragraph: { indent: { start: 720 * (level + 1), hanging: 360 } } },
  }));

  const doc = new d.Document({
    creator: 'DigiDraw',
    title,
    styles: {
      default: {
        // Arial has Arabic glyphs, so mixed text keeps one look.
        document: { run: { font: 'Arial', size: 22 }, paragraph: { spacing: { line: 300 } } },
      },
    },
    numbering: {
      config: [
        { reference: 'bullets', levels: bulletLevels },
        { reference: 'numbers', levels: numberLevels },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 in twips
            margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 }, // 1 inch
          },
        },
        children,
      },
    ],
  });
  return d.Packer.toBlob(doc);
}
