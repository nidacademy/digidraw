/**
 * A document as a PDF file (browser only), on A4 with 1-inch margins.
 *
 * - Desktop app: the page is printed to PDF by Electron's own engine
 *   (`window.digidrawDesktop.savePdf`), so the text stays real, selectable text
 *   and the app asks where to save it.
 * - Browser: there is no print-to-file without the print dialog, so the page is
 *   drawn with html2canvas and placed page by page into a PDF with jsPDF. Page
 *   breaks fall between lines, pictures and table rows, never through them.
 *   Text in this PDF is a picture (Arabic always looks right); Print → "Save as
 *   PDF" still gives selectable text.
 * The libraries are loaded only when a PDF is made.
 */
import { fileName, page, saveBlob } from '@/lib/documentExport';

/** A4 at 96 dpi: 794 × 1123 px, minus 1-inch (96 px) margins. */
const CONTENT_W = 602;
const CONTENT_H = 931;
const MARGIN_MM = 25.4;
const CONTENT_W_MM = 210 - 2 * MARGIN_MM;
const SCALE = 2;

interface DesktopBridge {
  savePdf?: (html: string, name: string) => Promise<{ saved: boolean; canceled?: boolean; path?: string; error?: string }>;
}
const desktop = () => (typeof window !== 'undefined' ? (window as unknown as { digidrawDesktop?: DesktopBridge }).digidrawDesktop : undefined);

/** Where a page may end: the bottoms of lines, pictures, rows and blocks (never right after a heading, which stays with its text). */
const BREAKABLE = 'p, li, tr, img, figure, pre, blockquote, hr, table, ul, ol';

async function renderPages(title: string, bodyHtml: string): Promise<Blob> {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas-pro'), import('jspdf')]);
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = `position:fixed;left:-10000px;top:0;width:${CONTENT_W}px;height:1200px;border:0;`;
  document.body.appendChild(frame);
  try {
    const doc = frame.contentDocument!;
    doc.open();
    // The print page, laid out at the width of an A4 text column.
    // flow-root keeps the last block's bottom margin inside the body, so nothing is cut off.
    doc.write(
      page(title, bodyHtml).replace(
        '</style>',
        `body{margin:0!important;padding:0 0 4px!important;max-width:none!important;width:${CONTENT_W}px;background:#fff;display:flow-root}</style>`,
      ),
    );
    doc.close();
    // Checkboxes draw poorly in the capture: use ☐ / ☑ like the Word export.
    doc.querySelectorAll('input[type=checkbox]').forEach(box => box.replaceWith(doc.createTextNode((box as HTMLInputElement).checked ? '☑' : '☐')));
    await Promise.all(Array.from(doc.images).map(img => (img.complete ? null : new Promise(r => ((img.onload = r), (img.onerror = r))))));
    await doc.fonts?.ready;

    const body = doc.body;
    const top = body.getBoundingClientRect().top;
    const total = Math.ceil(body.getBoundingClientRect().height);
    const ends = Array.from(body.querySelectorAll(BREAKABLE))
      .map(el => Math.round(el.getBoundingClientRect().bottom - top))
      .filter(y => y > 0)
      .sort((a, b) => a - b);

    const canvas = await html2canvas(body, { scale: SCALE, backgroundColor: '#ffffff', useCORS: true, windowWidth: CONTENT_W, logging: false });
    // Pages follow what was actually drawn.
    const drawn = Math.min(total, Math.floor(canvas.height / SCALE));
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    let start = 0;
    let first = true;
    while (start < drawn - 2) {
      const limit = start + CONTENT_H;
      let end = drawn <= limit ? drawn : Math.max(...ends.filter(y => y > start + CONTENT_H * 0.3 && y <= limit), 0);
      if (!end) end = limit; // one block taller than a page: cut it
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = Math.max(1, Math.round((end - start) * SCALE));
      slice.getContext('2d')!.drawImage(canvas, 0, Math.round(start * SCALE), canvas.width, slice.height, 0, 0, canvas.width, slice.height);
      if (!first) pdf.addPage();
      first = false;
      pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, MARGIN_MM, CONTENT_W_MM, ((end - start) * CONTENT_W_MM) / CONTENT_W);
      start = end;
    }
    pdf.setProperties({ title, creator: 'DigiDraw' });
    return pdf.output('blob');
  } finally {
    frame.remove();
  }
}

/**
 * Save the document as a PDF. Resolves to false when the user cancelled the
 * desktop app's save dialog.
 */
export async function saveDocumentPdf(title: string, bodyHtml: string): Promise<boolean> {
  const bridge = desktop();
  if (bridge?.savePdf) {
    const result = await bridge.savePdf(page(title, bodyHtml), fileName(title));
    if (result.error) throw new Error(result.error);
    return result.saved;
  }
  saveBlob(await renderPages(title, bodyHtml), `${fileName(title)}.pdf`);
  return true;
}
