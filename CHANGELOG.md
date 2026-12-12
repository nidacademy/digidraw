# Changelog

All notable changes to DigiDraw (called Skairo up to 0.8) are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - 2026-12-12

### Added

- **Claude (MCP)** in the desktop app: Claude Desktop and Claude Code can now create and edit your boards, diagrams, presentations, courses and documents. Turn it on in Settings → Claude (MCP); one click connects Claude Desktop. Claude writes the content and DigiDraw designs it with its own templates, live in the window, and every change can be undone. No AI key is needed.

### Security

- Updated libraries with known vulnerabilities (cross-spawn, DOMPurify, PostCSS, nanoid, lodash-es, KaTeX, tar, minimatch).

## [0.0.1] - 2026-12-05

### Changed
- **No more Home page.** The app opens on My whiteboards, which has the New whiteboard button and search; Home is gone from the sidebar, and the button left of a board's title goes back to My whiteboards.
- My whiteboards shows DigiDraw's name, version and the Nid Academy credit (linked to its YouTube channel) in place of the board and element counts.
- The old Skairo name is gone from the app's code, and its GitHub home is now `nidacademy/digidraw` (the old address still works). Your boards, documents and settings are untouched.

## [0.10.0] - 2026-12-04

### Added
- **Desktop app updates.** The app checks GitHub Releases when it starts and every few hours. When a newer version is out, **Update available** appears in the sidebar above Settings, with the version; its panel shows what changed and downloads the update with a progress bar. On Windows it installs and restarts by itself; on the Mac it opens the new version for you to drag into Applications (the app is not signed with an Apple Developer ID, which a silent Mac update requires); an AppImage replaces itself and restarts. Every download is checked against the release before it is used. Settings → About has **Check for updates**.
- **Templates Library: 36 new templates** (62 in all). 24 more diagram types in Diagramming: sequence, state machine, class, entity relationship, data flow, dependency graph, deployment, layered architecture, mind map, timeline, Gantt, branch graph, kanban, customer journey, cycle, pyramid, 2×2 matrix, Sankey, treemap, and bar, line, pie, radar and heatmap charts. Three new categories: **One-page answers** (a tall page that answers a question: the conclusion first, then one panel per question), **Architecture Diagnosis** (dependency cycles, hotspots, layer rules and a findings report) and **Story walkthroughs** (numbered slides that walk through a diagram step by step; Present plays them in order).

- **Editorial look**, adapted from the open-source diagram-design skill: a new **Editorial** AI style (light-grey paper, thin dark lines, one orange accent for what matters, serif title, sans names). Three new board fonts come with it: Instrument Serif, Geist and Geist Mono.
- **AI courses that follow the subject.** With a Course template chosen (Video Course Handout, Lesson, Course Strip), the AI no longer just rewrites the sample's text: it plans the course around your subject and writes as many pages, sections or slides as it needs, each with the parts that suit it (terms, tables, labelled screenshots, trees, use cases with examples, prompt examples, steps, comparisons). The template's own style draws it, and the contents list is built from the pages. Length (Short / Standard / Detailed) now applies to these templates, and English, French or Spanish courses are laid out left to right.
- **Library templates that follow the subject.** Generate with AI no longer just rewrites a library template's sample text: the AI decides how many items each of its lists needs (cards, steps, bullet points, table rows, kanban cards, boxes in a column with their arrows), and the template grows or shrinks to fit. Boxes, panels and the frame grow with their content, and what's below moves down. Arrows between steps and from a hub to each box are redrawn, and numbers continue. Diagrams whose shapes carry meaning (charts, trees, fishbones, timelines, blueprint lanes) keep their shape, with only their text rewritten. Step-by-step walkthroughs and Story walkthroughs work as before. Length (Short / Standard / Detailed) now applies to every template.
- **Diagram Design category: 92 templates** in that look, the whole diagram-design gallery redrawn with DigiDraw's own text and generic names: architecture variants (data lake, containment, before and after, current state, high level, deployment, order platform), data platform integration and access matrix, trees, org chart, dependency graphs and arc diagram, class and database schema, process lanes, loops, lifecycle, flowcharts, sequences, event flow, kanban, Gantt, schedule network, branch history, fishbone, journey, story map, service blueprint, traceability, procedure chart, packet fields, pathway, 18 chart types (line, scatter, bubble, beeswarm, box plot, bump, heatmap, Marimekko, polar, radar, ridgeline, Sankey, slopegraph, streamgraph, treemap, unit grid, Venn, waterfall) and 3D boards (axonometric floor plans of an office, a campus, a coffee shop and a warehouse; exploded views of an app stack, an AI assistant stack, a keyboard, a phone and an unboxing). The gallery's animated boards are **step-by-step walkthroughs** (numbered slides that Present plays in order and the slide show swaps in place). The 12 Editorial boards are part of it, with new names (for example "Architecture · request path").

- **Step-by-step walkthroughs.** Select a diagram (a frame, or two or more boxes) and click **Walkthrough**, or turn on **Step-by-step walkthrough** in Generate with AI: you get an overview slide, then one slide per step that lights up the next part in orange and fades what comes later. Steps follow the arrows (reading order when there are none), and Present plays them in order, like a slide show: the slide stays still and only the next part lights up. Walkthrough slides too big for the screen are fitted when presenting; other slides still start at 100%.

- **Slide show while presenting.** A new button beside the laser pointer (on by default, remembered) shows one slide at a time: everything around the current slide is hidden, slides change in place instead of gliding across the board, and slides bigger than the screen are fitted. Turn it off to glide across the board as before.

### Changed
- Slides present in the order they sit on the board: rows from top to bottom, left to right, with a numbered set of slides (a template's or a walkthrough's) kept together where the whole set sits. A diagram, the walkthrough made from it and a second walkthrough now play in that order.
- The first slide of a presentation is sized like the others (it was fitted before the header had hidden).
- Straight up-and-down or side-to-side arrows in library templates now point exactly at their box instead of veering to one side.
- **Generate with AI: choose the template by its picture.** The Template list is now a gallery with a preview of every AI style and library template, grouped by category, with search. The chosen template shows as a small picture in the dialog; Change opens the gallery again.

## [0.9.0] - 2026-12-04

### Changed
- **Templates Library: 26 templates in 4 categories** (Diagramming, Explainers, Software & Systems, Course). The Research & Analysis, Strategy & Planning, Planners & Productivity, Agile Workflows, Meetings & Workshops, Brainstorming, Wireframes, Education and Icebreakers & Games categories were removed (74 templates), and Visualize no longer offers those boards as frameworks.
- **Templates Library: only templates free of trademark and ownership questions.** Removed 10 templates based on owned or branded frameworks (Business Model Overview, Startup Plan on a Page, Offer & Customer Fit, Product Hypothesis Board, Six Viewpoints, Purpose Circles, Growth-Share Matrix, Estimation Cards, Strategy Diamond, What? So What? Now What?). Renamed Youtube Template to Video Course Handout and AWS Serverless Event-Driven System to Serverless Event-Driven System; software diagrams, sample notes and the course templates use generic words instead of company and product names (for example "Payment provider", "Search trends tool", "Assistant Name"). The Course Strip's tools slide now lays out every row the same way.
- **Library suggestions** (✨ tab) no longer offer packs of company or product logos (cloud providers, DevOps tools, databases and others); the packs of plain shapes stay.
- A new, empty board no longer shows arrows pointing at the menu, toolbar and help button; its centre (Generate with AI, Open a board file, Help) stays.
- **Skairo is now DigiDraw AI Whiteboard** (*Think it. Prompt it. Draw it.*, [digidraw.si](https://digidraw.si)): the name, tagline and descriptions in the app, the browser tab, the desktop app and its installers (`DigiDraw-<version>-…`). Boards, documents, settings and keys carry over: the desktop app copies the Skairo data folder on its first launch.
- **New DigiDraw logo**: the "D" with a pen in the sidebar, title bar and Settings, the full logo on the welcome page (sharp at any size, in light and dark mode), the browser tab icon and the desktop app icon.
- **Board files are `.digidraw`**: Save to file (⌘S) and My Whiteboards download `.digidraw`; Open a board file (⌘O) opens `.digidraw` and older `.excalidraw` files. Backups are named `digidraw-backup-<date>.json`.
- **Settings → Customization** now offers only the accent colour and the interface font; the app's name, tagline and logo are DigiDraw's and can no longer be changed (custom ones saved earlier are no longer used).
- The editor no longer names the drawing engine anywhere: its menus, dialogs and font names use DigiDraw's own wording, the Help dialog's outside links are gone, and the Library's ✨ tab keeps the curated packs without the link to the outside catalog.
- **Font family option**: the quick picks and the "more fonts" button sit on one row (the third button used to wrap), the button lights up when the text uses a font from the menu, and the menu has the panel's look, with each font written in itself and no stray quote marks around names such as "Lilita One".

### Added
- **Choose the picture model in Settings → AI integration → Pictures**, next to the service, like the text model: every model your key can use is listed, grouped by maker, with a Reload button and an option to type any other model id. kie.ai now offers all 40 of its text-to-image models (Nano Banana 2/Pro, Imagen 4, GPT Image, Seedream, Flux, Qwen, Grok, Ideogram, Kling…), each sent with the settings that model expects.
- **Linux app**: DigiDraw for 64-bit Linux as an AppImage (`DigiDraw-<version>-x86_64.AppImage`), built with every release next to the Mac and Windows apps.
- **12 more fonts for board text** (Font family → the "more fonts" button): Arabic fonts Cairo, Tajawal, Amiri, Aref Ruqaa and Lalezar (tagged "عربي"), plus Inter, Caveat, Patrick Hand, Permanent Marker, Playfair Display, Merriweather and JetBrains Mono. They come with the app, so they also work offline in the desktop app. Boards that use them show Excalidraw's default font when opened outside Skairo.
- **Text format bar**: while you type or when text is selected, a compact Word-style panel appears beside it, on its left (on its right when the text is at the left edge); drag its grip to put it anywhere (it stays there; double-click the grip to bring it back beside the text). It has font (each shown in itself, Arabic fonts tagged), size (− / +, S M L XL or any number), bold and italic (⌘B / ⌘I; in a font without them, such as the default Hand-drawn, they offer the fonts that have them), text colour, highlight, left / centre / right alignment, right-to-left / left-to-right and line spacing. Changes apply to the whole text box (or to every selected text) and typing carries on. A highlight is a soft box behind the text that follows it; on a label inside a shape it fills the shape.
- **Text styles, format painter, clear formatting and lists** in the text panel: a Styles menu (Title, Heading, Subheading, Body, Caption, Quote, plus your own styles saved from a text you formatted); a format painter (click it, then click another text to copy the format; double-click it to paint several, Esc stops); Clear formatting (back to the default: Comic Shanns, 20, black, no highlight or list); new text starts in Comic Shanns; bulleted and numbered lists, where Enter adds the next bullet or number and the numbering is kept right.

### Fixed
- Pollinations' picture models no longer include video, SVG and animated GIF models, which can't fill a picture box.

## [0.8.0] - 2026-11-28

### Added
- **Download documents as PDF or Word**: the Download button in a document now offers PDF (A4, 1-inch margins; in the desktop app with selectable text and a Save dialog), Word (.docx with headings, lists, checklists, tables, pictures and drawings; Arabic paragraphs right to left) and the web page (.html).
- **Visualize** (⚡ next to AI Pen when text is selected, or "Visualize my text" in Generate with AI): your text as ready-made visuals in 13 categories (mind map, process, data, timelines, comparison, business frameworks, brainstorming, parts of a whole, problems and solutions, visual metaphors, narrative, cause and effect, hierarchy). About 80 visuals: stairs, journey, gantt, pyramid, funnel, iceberg, bullseye, versus, balance, podium, Venn, bridge, mountain, lens, prism, dialogue, root causes, charts from the numbers in your text (bar, line, area, pie, donut, waterfall) and more, plus library frameworks (SWOT, PESTLE, Fishbone, Ansoff…) that the AI fills from your text. Change the style, orientation and detail, and click one to add it to the board.
- **Visualize in Documents**: select text and click ⚡ Visualize on the selection bar (or the ⚡ toolbar button, which also works with pasted text). The visual you pick goes into the page under the text as a drawing you can edit.
- **Generate with AI: every template**: a Template dropdown lists the AI styles and every library template (Youtube Template, Lesson, SWOT, Kanban…). With a library template, the AI writes all its text about your subject and keeps the template's pages, layout and colours.
- **Youtube Template** (Templates → Course): an Arabic course handout for YouTube videos, with copper section labels, "Arabic - English" terms, a contents list, pricing table, labelled screenshot, use-case tree and a bad/good prompt example. Its nine pages are numbered frames, so it presents page by page.

## [0.7.0] - 2026-11-27

### Added
- **Documents** (under Templates in the sidebar): write and organise notes like in a word processor, with headings, lists, checklists, tables, highlights, links and pictures (paste or drop them). Arabic and English lines can share a page. Documents save as you type, can be searched and favourited, download as .html (opens in Word and Google Docs) or print to PDF, and are included in Settings backups.
- **A4 pages** in Documents: the page is A4 with 1-inch margins, grows a page at a time with page ends marked, the header counts the pages, and printing uses A4.
- **AI in Documents** (✨ AI button or ⌘J): write at the cursor (continue writing, outline, brainstorm, introduction, key points, summary, action items as a checklist) or rewrite selected text (expand, shorten, simplify, bullets, translate, fix…), with the same AI services and auto switch as the board. It writes long, detailed content: Short ~150, Medium ~400, Long ~800 or In depth ~1,500 words, organised into sections, plus a **Full draft** action for a complete document.
- Documents: lists and quotes in Arabic text have their bullets and bar on the right.
- Documents: the **AI Pen** bar appears above selected text (Expand, Shorten, Simplify, Fix, Translate, or the full panel next to the text).
- Documents: **drawings**: shapes, arrows, diagrams, templates and your shape library, drawn in the board editor and placed on the page; double-click one to edit it again.
- Documents: select text and choose **Diagram** on the selection bar (Best fit, Flowchart, Mind map, Timeline, Cycle, Tree, Cards, Compare): AI draws that text as a diagram under it, editable like any drawing.
- Documents: **Import to whiteboard** (on each document in the list and in the open document): puts the document on a new board or beside an existing board's content, as text, pictures and shapes you can edit, in one frame named after it.
- Documents: **AI diagram** and **AI picture** buttons: describe it and AI draws the diagram or makes the picture (uses the picture service from Settings).
- **Auto switch** (Settings → AI integration, on by default): when the chosen AI service or model is busy, Skairo tries its other models, then every other service with a key, so AI Diagram, AI Pen and pictures keep going.
- **Model lists**: adding an API key now loads the models it can use, and each key gets a default text and picture model picker.

### Fixed
- The **In use** label in API keys only shows on a service that has a key.
- **Desktop app**: presenting now fills the screen, without the title bar or the Mac's window buttons.

## [0.6.0] - 2026-11-23

### Added
- **Welcome page**: the first launch opens a welcome page (English or Arabic, from the system language, with a switch) before Home, with Get started and the Nid Academy credit.
- **About** in Settings: the app version and who made it, with links to the website, YouTube and GitHub.

### Changed
- **Light mode** is now the default theme for new installs. Dark mode is one click away in the sidebar or Settings, and an existing choice is kept.
- **Mac app**: the grey system title bar is gone. A slim title bar in the app's own colours (light or dark) holds the name, with the window buttons at the left.

## [0.5.2] - 2026-11-22

### Fixed
- **Mac app**: a downloaded copy no longer says "Skairo is damaged and can't be opened". The app is now signed (ad hoc), so macOS treats it as an app from an unidentified developer: open it once from System Settings → Privacy & Security → Open Anyway.

## [0.5.1] - 2026-11-22

### Changed
- **Windows app**: the File / Edit / View / Window menu bar and the white system title bar are gone. A slim title bar in the app's own colours (light or dark) holds the logo and name, with the window buttons at the right.

## [0.5.0] - 2026-11-22

### Added
- **Make slides** switch in the AI Diagram dialog: any template can come out as presentable 16:9 slides (an intro, one frame per section and a summary), or as one diagram with no frames. Picking Course Slides turns it on; the choice is remembered.

### Changed
- The **Phishing: Spot the Trap** explainer (Explainer: Risks and Actions) reads better: clearer wording, a real-versus-fake email comparison instead of an arrow, card text without lone words on the last line, and a tip box that fits its text.
- A new install starts with no boards instead of six sample diagrams. The templates are still one click away in Templates.

### Removed
- **AI Script** (speaker notes, storyboards and My style), the speaker-notes panel while presenting (N) and the Video Storyboard template. Notes already saved on frames stay in the board data but are no longer shown.

## [0.4.0] - 2026-11-22

### Added
- **AI Script** (editor header): writes speaker notes for the slides of a board, at a chosen talk time (30 s to 5 min) and language. Notes can be edited by hand and are saved with the board.
- **Speaker notes while presenting**: press N (or the notes button in the slide bar) to show the current slide's notes and their speaking time.
- **New storyboard**: AI Script plans a short explainer video from a topic, one frame per scene with a picture area, the narration and its length. The narration becomes the speaker notes. Arabic storyboards are laid out right to left.
- **My style**: paste a few of your own scripts and the AI writes a style guide (tone, hooks, rhythm, endings) that later scripts follow. You can edit the guide.
- A **Video Storyboard** template (Explainers) with a worked example.
- **Templates Library**: 36 ready-made framework boards in 8 categories: research (SWOT, PESTLE, empathy map, customer journey, affinity diagram, competitor analysis), strategy (Lean and Business Model Canvas, value proposition, Eisenhower, BCG, Ansoff, OKRs, roadmap, timeline), agile (Kanban, Scrum board, retrospective, stand-up, story map), meetings (agenda & minutes, kick-off, RACI, What? So What? Now What?), brainstorming, diagramming (fishbone, Venn, org chart), education (Frayer, Cornell notes, KWL) and icebreakers. Each is fully editable and sits in its own frame, so it presents as a slide.
- 32 more templates: retrospectives (Sailboat, Hot Air Balloon, Start/Stop/Continue, Starfish, 4L), Planning Poker, Magic Estimation, a social media pipeline, effort/impact and stakeholder matrices, a risk matrix, Strategy Diamond, Golden Circle, an objectives action plan, Lean UX Canvas, swim lanes, a site map, a service blueprint, Johari Window, Six Thinking Hats, 5 Whys, a Likert scale, a bull's eye, a workshop day plan, SCAMPER, a user persona, two icebreakers, and a new Planners & Productivity category (weekly, monthly and yearly planners, a to-do list).
- 24 more templates, including a new **Wireframes** category (website, mobile app and dashboard wireframes), a system context diagram, a process flowchart, a user flow, SOAR analysis, a perceptual map, scenario planning, product-market fit, a marketing plan, a now/next/later roadmap, a stakeholder engagement matrix, a communication plan, a project status report, an event plan, a content calendar, one-on-one and weekly team meetings, a team working agreement, stepladder brainstorming, a skills matrix, a training needs analysis and user story cards.
- Templates that matched a trademarked or separately licensed name or layout now have their own name and design: Business Model Overview, Startup Plan on a Page, Offer & Customer Fit, Product Hypothesis Board, Estimation Cards, Six Viewpoints, Purpose Circles and Growth-Share Matrix.
- **Explainers**: 7 hand-drawn explainer sheets (tall pages that explain one topic): numbered sections, key principles, how it works, key cards, tips with examples, hub and spokes, and risks and actions.
- An **Explainer pieces** pack in the Library: 14 drag-in parts for building your own explainer (title with underline, intro box, section label, numbered cards, icon columns, process steps, takeaway box, tip with example, checklist, term list, hub and spokes and more).
- Text in pieces inserted from the Library, and in templates inserted into an open board, is measured with the loaded font, so multi-colour lines no longer run words together.
- The Templates screen is now a browsable library with search, category filters, live previews and a detail view.
- A **Templates** button in the editor's top bar (and the main menu) inserts a template into the open board.
- A board opened for the first time is zoomed to fit, so big templates show whole.

### Changed
- **New look**: a calmer workspace design with navy-charcoal dark surfaces, soft rounded panels and a blue accent by default (copper is still available in Settings → Customization).
- The sidebar lists your boards (favorites first). It hides when you open or create a board, so the canvas gets the full width; the sidebar button at the left of the editor's top bar shows it again to switch boards. Its collapsed state is remembered.
- In the editor, the drawing tools float at the bottom centre and the style panel at the top right. Drag the grip to move the tools; double-click it to dock them at the bottom again.
- The editor's top bar is a breadcrumb (Home › board title) with AI Diagram, AI Pen, Present and focus mode on the right. Focus mode also hides the sidebar button.

## [0.3.0] - 2026-11-20

### Added
- **Windows app**: a 64-bit installer (`Skairo-<version>-Setup-x64.exe`) for Windows 10 and 11, with Start menu and desktop shortcuts. Same features as the Mac app; boards are stored in `%APPDATA%\Skairo`.
- Release workflow that builds the Mac and Windows apps on GitHub Actions for each version tag.

### Changed
- **Mac app**: closing the window no longer quits the app; click the Dock icon to open it again, and quit with ⌘Q.

## [0.2.0] - 2026-11-19

- **Skairo** · *Ideas deserve a canvas.* New name, tagline, logo and browser and Mac app icons, with neutral names for the course templates, AI looks and library pack. Boards, images, the shape library, keys and settings saved by earlier builds are moved over on first start.

### Added
- **AI Pen**: select a frame, text or shape (✨ AI Pen button) or drag a box with the pen tool, then describe what to write. The answer (headings, paragraphs, bullets, steps, definitions or cards) is placed in the board's style, uses the surrounding text as context, and can replace the selected text. One undo step.
- **AI Pen quick actions and length**: one-click actions (Explain, Expand, Definition, Key points…; titles get topic actions), a Short / Medium / Long switch with firm word targets, and one automatic follow-up that adds content when an answer comes back too short.
- **Presentation**: starts at 100% zoom with the view unlocked (the lock button turns it on); the laser pointer has its own always-visible button and shows a red dot in place of the cursor.
- **Presenter tools**: right-click (two-finger click) while presenting opens a tools rail on the right: pointer, laser, spotlight, pen, highlighter, line, arrow, rectangle, ellipse, diamond, text, eraser, ink colours, zoom in/out, 100%, fit slide, clear drawings, lock view. Drawings are temporary and cleared when the presentation ends.
- **Customization** (Settings): upload your own logo, change the app name and tagline, pick an accent colour (presets or any colour) and the interface font. Applies across the app and the editor right away.
- **Fit-to-content text boxes**: wrapped text boxes shrink to their longest line (Arabic, English and mixed), and keep manual resizing.
- Professional repository setup: README with screenshots, documentation in `docs/`, contributing and security guides, issue and pull request templates, CI (lint, type check, build).
- `npm run typecheck` script, `.nvmrc` (Node.js 22 LTS) and `engines` (Node.js 20 or later).

## 0.1.0

First internal build.

### Added
- **Editor** built on Excalidraw 0.18, with a movable toolbar and a branded skin in light and dark.
- **Screens**: Home, My Whiteboards, Favorites, Templates and Settings, with a technical look (blueprint grid, JetBrains Mono).
- **Templates**: architecture patterns (microservices, OAuth 2.0, serverless, database schema and more) and the course Lesson / Course Strip layouts.
- **Shape library** with architecture shapes, course lesson pieces and community packs from libraries.excalidraw.com, grouped by pack.
- **Generate with AI**: visual templates, five languages (including right-to-left Arabic), three lengths, and an expansion pass for short answers.
- **AI integration settings**: keys and models for Gemini, OpenRouter, Anthropic, OpenAI and Pollinations (text) and Pexels, Pollinations and kie.ai (pictures), with a key test.
- **Presentation mode**: frames as slides, laser pointer, locked view, hidden controls with a toggle.
- **Backups**: single board as `.excalidraw`, all boards with images as a Skairo backup.
- **Mac app** (Apple Silicon, unsigned) built with Electron, running the Next.js server inside the app.

[Unreleased]: https://github.com/nidacademy/digidraw/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/nidacademy/digidraw/compare/v0.0.1...v0.1.0
[0.0.1]: https://github.com/nidacademy/digidraw/compare/v0.10.0...v0.0.1
[0.10.0]: https://github.com/nidacademy/digidraw/compare/v0.9.0...v0.10.0
[0.9.0]: https://github.com/nidacademy/digidraw/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/nidacademy/digidraw/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/nidacademy/digidraw/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/nidacademy/digidraw/compare/v0.5.2...v0.6.0
[0.5.2]: https://github.com/nidacademy/digidraw/compare/v0.5.1...v0.5.2
[0.5.1]: https://github.com/nidacademy/digidraw/compare/v0.5.0...v0.5.1
[0.5.0]: https://github.com/nidacademy/digidraw/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/nidacademy/digidraw/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/nidacademy/digidraw/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/nidacademy/digidraw/releases/tag/v0.2.0
