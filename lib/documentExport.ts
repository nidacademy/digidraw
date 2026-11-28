/**
 * Documents out of the app (browser only): a standalone .html file (opens in
 * any browser, Word and Google Docs, pictures included), printing on A4 with
 * 1-inch margins, and the shared helpers of the PDF (lib/documentPdf.ts) and
 * Word (lib/documentDocx.ts) exports.
 */

const escape = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Keep the title readable (Arabic included) but safe as a file name. */
export const fileName = (title: string) =>
  title
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'document';

/** Print styles: a plain page, close to the editor's sheet. */
const STYLE = `
  body { font-family: -apple-system, 'Segoe UI', Roboto, 'Noto Sans Arabic', Arial, sans-serif; color: #16171d; line-height: 1.6; max-width: 760px; margin: 40px auto; padding: 0 24px; font-size: 15px; }
  h1 { font-size: 2em; line-height: 1.2; margin: 0.8em 0 0.4em; }
  h2 { font-size: 1.45em; margin: 1.2em 0 0.4em; }
  h3 { font-size: 1.15em; margin: 1.1em 0 0.3em; }
  p { margin: 0.4em 0; }
  img { max-width: 100%; height: auto; border-radius: 6px; }
  figure { margin: 1em 0; text-align: center; }
  figure img { border-radius: 0; }
  blockquote { margin: 0.8em 0; padding: 0.2em 1em; border-inline-start: 3px solid #4c6ef5; color: #5f6270; }
  pre { background: #f3f4f7; padding: 12px 14px; border-radius: 8px; overflow-x: auto; font-size: 0.9em; }
  code { font-family: ui-monospace, Menlo, monospace; background: #f3f4f7; padding: 0.1em 0.3em; border-radius: 4px; font-size: 0.9em; }
  pre code { background: none; padding: 0; }
  mark { background: #fff3bf; padding: 0 0.1em; }
  hr { border: none; border-top: 1px solid #e2e4eb; margin: 1.5em 0; }
  table { border-collapse: collapse; width: 100%; margin: 0.8em 0; }
  th, td { border: 1px solid #e2e4eb; padding: 6px 10px; text-align: start; vertical-align: top; }
  th { background: #f3f4f7; }
  ul[data-type="taskList"] { list-style: none; padding-inline-start: 0.3em; }
  ul[data-type="taskList"] li { display: flex; gap: 0.5em; }
  ul[data-type="taskList"] li > label { flex: none; }
  ul[data-type="taskList"] li > div { flex: 1; }
  a { color: #4463dd; }
  @page { size: A4; margin: 25.4mm; }
  @media print { body { margin: 0; padding: 0; max-width: none; } }
`;

export function page(title: string, bodyHtml: string) {
  return `<!doctype html>
<html dir="auto">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<style>${STYLE}</style>
</head>
<body>
<h1>${escape(title)}</h1>
${bodyHtml}
</body>
</html>`;
}

/** Hands a file to the browser's downloads. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDocument(title: string, bodyHtml: string) {
  saveBlob(new Blob([page(title, bodyHtml)], { type: 'text/html' }), `${fileName(title)}.html`);
}

/** Print through a hidden frame, so only the document is printed, not the app. */
export function printDocument(title: string, bodyHtml: string) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  if (!win) {
    frame.remove();
    return;
  }
  win.document.open();
  win.document.write(page(title, bodyHtml));
  win.document.close();
  const done = () => setTimeout(() => frame.remove(), 1000);
  // Wait for the pictures, then print.
  const images = Array.from(win.document.images);
  Promise.all(images.map(img => (img.complete ? null : new Promise(r => ((img.onload = r), (img.onerror = r)))))).then(() => {
    win.focus();
    win.print();
    done();
  });
}
