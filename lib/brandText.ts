/**
 * Keeps the drawing engine's name out of the editor UI.
 *
 * DigiDraw's canvas is the MIT-licensed Excalidraw package (credited in
 * THIRD_PARTY_NOTICES.md, as its licence requires). A few of the package's own
 * strings name it ("Mermaid to Excalidraw", "Excalidraw Library", the
 * Excalifont font) and it has no way to change them, so `watchBrandText`
 * rewrites them in the DOM it renders, as it renders them. Its links to its
 * own websites are hidden in editor-theme.css.
 *
 * The user's text is never touched: the text editor (textarea), inputs and
 * contenteditable areas are skipped, and board content is drawn on a canvas.
 */

const RULES: [RegExp, string][] = [
  [/Excalifont/g, 'Hand-drawn'],
  [/Excalidraw\+?/g, 'DigiDraw'],
];
const TEST = /Excali/;
const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];

/** The engine's font names as DigiDraw shows them (used by our own menus too). */
export function displayFontName(name: string): string {
  return name === 'Excalifont' ? 'Hand-drawn' : name;
}

const rewrite = (s: string) => RULES.reduce((acc, [re, to]) => acc.replace(re, to), s);

/** Only the engine's own UI (it renders into `.excalidraw` containers, dialogs included), never the user's text. */
const skip = (el: Element | null): boolean =>
  !el?.closest('.excalidraw') || !!el.closest('textarea, input, [contenteditable="true"], .excalidraw-wysiwyg, [data-brand-keep]');

function fixElement(el: Element) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v && TEST.test(v) && !skip(el)) el.setAttribute(a, rewrite(v));
  }
}

function fixTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (TEST.test(root.nodeValue ?? '') && !skip(root.parentElement)) root.nodeValue = rewrite(root.nodeValue!);
    return;
  }
  if (!(root instanceof Element)) return;
  fixElement(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      if (TEST.test(n.nodeValue ?? '') && !skip(n.parentElement)) n.nodeValue = rewrite(n.nodeValue!);
    } else fixElement(n as Element);
  }
}

/**
 * Rewrites the engine's name in its UI under `root`, now and later. Pass
 * `document.body`: the engine renders its dialogs outside the editor, in their
 * own `.excalidraw` container at the end of the page. Returns a stop function.
 */
export function watchBrandText(root: HTMLElement): () => void {
  fixTree(root);
  const observer = new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'characterData') fixTree(r.target);
      else if (r.type === 'attributes') fixElement(r.target as Element);
      else r.addedNodes.forEach(fixTree);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  return () => observer.disconnect();
}
