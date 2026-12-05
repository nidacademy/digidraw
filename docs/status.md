# Status

Where the work stands and what is open. Update it when a release ships or an item closes.

## 2026-12-05

**Release in progress:** tag `v0.10.0` exists, but its installers are not published yet. The Release run (47441831242) failed twice at uploading the installers because the account's Actions storage was full; after the GitHub plan upgrade, re-run it with `gh run rerun 47441831242 --failed`, check the draft has the `.dmg`, `.exe` and `.AppImage`, publish it (`gh release edit v0.10.0 --draft=false --latest`) and delete that run's artifacts. Until then the latest published release is 0.9.0. Proposed, not approved: upload installers straight to the release instead of through artifacts. Remove this paragraph once 0.10.0 is published.

Current version: **DigiDraw 0.10.0** (tag `v0.10.0`: adaptive AI templates and courses, desktop updates; the repo stays private for now, so the in-app update check reports "up to date" until it is made public). Open items, most useful first:
1. Nobody has run the 0.9.0 or 0.10.0 installers yet: check the name and icon, that Skairo 0.8 boards are copied on first launch (`useDataFolder`), that AI keys work in the desktop app, and the desktop PDF export (`skairo:save-pdf`).
2. Once the repo is public, test a real update from 0.10.0 to the next version (Mac DMG, Windows installer, AppImage).
3. Dependabot PRs #28 / #29 (upload/download-artifact) clear a Node 20 deprecation warning in the release workflow.
4. Owner decisions pending: auto switch for pictures silently falls back from Pexels to paid generators (proposed: say so in Settings and add a separate pictures on/off); AI Pen answers land far below the selection on busy boards (`moveBelowObstacles`); keep or hide the grey hint under the toolbar; the Help dialog has no × (Esc or click outside); keep or remove the four method-like Diagram Design boards (Event flow, Story map, Pathway, Quadrant · scenarios).
5. Known UI nit: the text format bar can open over the style panel when the selection is near the right edge.
6. Brand leftovers: the README and its images were rebranded in PR #32; a clean vector of the owner's text logo would allow using it as an image (the app uses mark + live text).
7. Housekeeping: merged local branches can be deleted (keep `local-backup-old-history`).
