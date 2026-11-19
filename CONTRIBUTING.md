# Contributing

ArchDraw Studio is a private Nid Academy project. This guide is for people with access to the repository.

## Setup

```bash
nvm use            # Node.js 22 LTS (.nvmrc); 20 or later works
npm install
npm run dev        # http://localhost:3000
```

Read [CLAUDE.md](CLAUDE.md) and [docs/architecture.md](docs/architecture.md) before larger changes: they explain how the editor, the AI pipeline and storage fit together.

## Workflow

1. Branch from `master`: `feature/<short-name>`, `fix/<short-name>` or `docs/<short-name>`.
2. Keep each pull request to one change, and fill in the template.
3. Run the checks below before pushing; CI runs them too.
4. Add a line under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for anything a user would notice.

### Checks

```bash
npm run lint        # ESLint 9, including the React compiler rules
npm run typecheck   # TypeScript strict
npm run build       # production build (stop `npm run dev` first, see README)
```

There is no automated test suite. Check UI changes by running the app and using them in a browser, in light and dark mode, and for AI changes with at least one left-to-right and one Arabic description.

## Code style

- TypeScript strict; no `any` except for Excalidraw exports typed `any` (annotate their results).
- Imports from the repo root use the `@/*` alias.
- Brand colours come from the tokens in `app/globals.css` (and their hex copies in `components/editor-theme.css`); don't hard-code new colours.
- App screens use the shared pieces in `components/screens/techUi.tsx`.
- React compiler rules: no synchronous `setState` inside `useEffect`, no ref writes during render.
- A new visual template for AI generation is one entry in `lib/visualTemplates.ts`.

## Commits

Short imperative subject (under ~70 characters), optional body explaining why. Examples from history:

```
Presentation: toggle button for the controls instead of hover
AI providers, technical screen design and Mac app
```

## Releases

1. Update the version in `package.json` and move **Unreleased** in `CHANGELOG.md` under the new version.
2. `npm run desktop:build` → `dist-desktop/ArchDraw Studio-<version>-arm64.dmg`.
3. Tag and publish:

```bash
git tag v<version> && git push origin v<version>
gh release create v<version> "dist-desktop/ArchDraw Studio-<version>-arm64.dmg#ArchDraw-Studio-<version>-arm64.dmg" \
  --title "ArchDraw Studio <version>" --notes-file <notes.md>
```

## Secrets

Never commit API keys or `.env.local`. Keys belong in Settings → AI integration (browser storage) or in a local `.env.local`, which git ignores.
