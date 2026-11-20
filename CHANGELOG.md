# Changelog

All notable changes to Skairo are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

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

[Unreleased]: https://github.com/nidacademy/skairo/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/nidacademy/skairo/releases/tag/v0.2.0
