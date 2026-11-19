# Changelog

All notable changes to ArchDraw Studio are listed here, newest first.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Professional repository setup: README with screenshots, documentation in `docs/`, contributing and security guides, issue and pull request templates, CI (lint, type check, build).
- `npm run typecheck` script, `.nvmrc` (Node.js 22 LTS) and `engines` (Node.js 20 or later).

## [0.1.0] - 2026-11-19

First release.

### Added
- **Editor** built on Excalidraw 0.18, with a movable toolbar and an ArchDraw skin in light and dark.
- **Screens**: Home, My Whiteboards, Favorites, Templates and Settings, with a technical look (blueprint grid, JetBrains Mono).
- **Templates**: architecture patterns (microservices, OAuth 2.0, serverless, database schema and more) and the Nid Lesson / Nid Course Strip layouts.
- **Shape library** with architecture shapes, Nid Academy lesson pieces and community packs from libraries.excalidraw.com, grouped by pack.
- **Generate with AI**: visual templates, five languages (including right-to-left Arabic), three lengths, and an expansion pass for short answers.
- **AI integration settings**: keys and models for Gemini, OpenRouter, Anthropic, OpenAI and Pollinations (text) and Pexels, Pollinations and kie.ai (pictures), with a key test.
- **Presentation mode**: frames as slides, laser pointer, locked view, hidden controls with a toggle.
- **Backups**: single board as `.excalidraw`, all boards with images as an ArchDraw backup.
- **Mac app** (Apple Silicon, unsigned) built with Electron, running the Next.js server inside the app.

[Unreleased]: https://github.com/nidacademy/archdraw-studio/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/nidacademy/archdraw-studio/releases/tag/v0.1.0
