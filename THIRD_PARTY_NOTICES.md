# Third-party notices

DigiDraw is proprietary software (see [LICENSE](LICENSE)). It uses the open-source components below, which keep their own licenses. The full license text of every npm package is in its folder under `node_modules/`.

| Component | Version | License | Use |
|---|---|---|---|
| [Excalidraw](https://github.com/excalidraw/excalidraw) | 0.18 | MIT | Drawing engine and editor |
| [Excalidraw libraries](https://github.com/excalidraw/excalidraw-libraries) | | MIT | Community shape catalog (fetched on demand, not bundled) |
| [Next.js](https://github.com/vercel/next.js) | 15 | MIT | App framework and server routes |
| [React](https://github.com/facebook/react) / React DOM | 19 | MIT | UI |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) | 4 | MIT | Styling |
| [Lucide](https://github.com/lucide-icons/lucide) | | ISC | Icons |
| [Google Gen AI SDK](https://github.com/googleapis/js-genai) | 2 | Apache-2.0 | Gemini requests |
| [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript) | 1 | Apache-2.0 | Claude requests |
| [Electron](https://github.com/electron/electron) | 45 | MIT | Desktop app shell (Mac, Windows, Linux) |
| [electron-builder](https://github.com/electron-userland/electron-builder) | 26 | MIT | Desktop app packaging (build only) |
| [Archivo](https://fonts.google.com/specimen/Archivo) | | SIL OFL 1.1 | Interface font |
| [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono) | | SIL OFL 1.1 | Monospace font |
| [diagram-design](https://github.com/cathrynlavery/diagram-design) | | MIT | Design system of the Editorial AI style and Editorial templates (colours, type roles, focal-accent rule, legend strip), adapted |
| [Instrument Serif](https://github.com/Instrument/instrument-serif) | | SIL OFL 1.1 | Board font (Editorial titles) |
| [Geist](https://github.com/vercel/geist-font) / Geist Mono | | SIL OFL 1.1 | Board fonts (Editorial names and tags) |
| [Tiptap](https://github.com/ueberdosis/tiptap) | 3 | MIT | Documents editor |
| [docx](https://github.com/dolanmiu/docx) | 9 | MIT | Word export of documents |
| [jsPDF](https://github.com/parallax/jsPDF) | 4 | MIT | PDF export of documents in the browser |
| [html2canvas-pro](https://github.com/yorickshan/html2canvas-pro) | 2 | MIT | PDF export of documents in the browser |
| Board fonts (Amiri, Aref Ruqaa, Cairo, Caveat, Inter, Lalezar, Merriweather, Patrick Hand, Permanent Marker, Playfair Display, Tajawal…) | | SIL OFL 1.1 | Fonts for text on the board, via [Fontsource](https://fontsource.org); licences in [public/fonts/board/LICENSES.txt](public/fonts/board/LICENSES.txt) |

## Excalidraw (MIT)

```
MIT License

Copyright (c) 2020 Excalidraw

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

To regenerate the full list from the installed packages:

```bash
npx license-checker --production --summary
```

## diagram-design (MIT)

The Editorial AI style (`lib/visualTemplates.ts`) and the Editorial templates (`lib/editorialTemplates.ts`) adapt this project's design system: its colour tokens, type roles, the one-accent rule and the legend strip. No code, text or example content was copied; the boards and their content are DigiDraw's own.

```
MIT License

Copyright (c) 2025 Cathryn Lavery

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

