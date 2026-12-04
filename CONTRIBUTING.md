# Contributing

DigiDraw is a private Nid Academy project. This guide is for people with access to the repository.

## Setup

```bash
nvm use            # Node.js 22 LTS (.nvmrc); 20 or later works
npm install
npm run dev        # http://localhost:3000
```

Read [CLAUDE.md](CLAUDE.md) and [docs/architecture.md](docs/architecture.md) before larger changes: they explain how the editor, the AI pipeline and storage fit together.

## Workflow

1. Branch from `master`: `feature/<short-name>`, `fix/<short-name>` or `docs/<short-name>` (`release/<version>` for releases, see below).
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

1. Branch from `master` as `release/<version>`. Bump the version with `npm version <version> --no-git-tag-version` and move **Unreleased** in `CHANGELOG.md` into a dated section for the new version, with a compare link.
2. Commit `package.json`, `package-lock.json` and `CHANGELOG.md` together as `DigiDraw <version>`, open a pull request and merge it.
3. Tag the merge commit on `master` and push the tag: `git tag v<version> && git push origin v<version>`.
4. The Release workflow (`.github/workflows/release.yml`) builds the Mac `.dmg`, the Windows `Setup-x64.exe` and the Linux `.AppImage` and attaches them to a draft release for the tag.
5. Add the notes and publish it: `gh release edit v<version> --notes-file <notes.md> --draft=false --latest`.

To build one app locally, run `npm run desktop:build` on that platform (`.dmg` on a Mac, `.exe` on Windows, `.AppImage` on Linux).

## Secrets

Never commit API keys or `.env.local`. Keys belong in Settings → AI integration (browser storage) or in a local `.env.local`, which git ignores.
