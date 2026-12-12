# Claude (MCP)

The desktop app is an MCP server, so Claude Desktop and Claude Code can make and edit boards, diagrams, presentations, courses and documents in it. Claude writes the content; DigiDraw designs it with the same composer, visual templates and course builders as its own AI, so no AI key is needed. Every change happens in the open window, where the user sees it and can undo it. The plain web version has no MCP.

## Using it

1. In the desktop app: **Settings → Claude (MCP)**, turn on **Allow Claude to use DigiDraw** (off by default).
2. **Claude Desktop**: click **Connect to Claude Desktop**, then quit and reopen Claude Desktop. **Claude Code**: click **Copy command** and run it once in a terminal (`claude mcp add --scope user digidraw …`).
3. Ask Claude, e.g. "Make a DigiDraw presentation about photosynthesis in the Course Slides template", or "Read my onboarding board and add a step for email verification".

Claude doesn't need DigiDraw to be open: the first tool call opens it.

## How it works

```
Claude Desktop / Claude Code ──stdio──► <DigiDraw executable> in Node mode, running Resources/mcp/bridge.cjs
                                              │ answers initialize and tools/list itself
                                              │ tools/call: HTTP POST + token (opens DigiDraw if it isn't running)
                                              ▼
Other MCP clients ──HTTP + token──► electron/mcp/server.cjs on 127.0.0.1:38918/mcp (main process)
                                              │ IPC 'digidraw:mcp-call' (opens the window if needed)
                                              ▼
                              page: useMcpBridge → lib/mcp/tools.ts → editor / storage / documents
```

| Piece | File | Notes |
|---|---|---|
| Protocol and tool list | `electron/mcp/protocol.cjs` | Hand-written JSON-RPC (initialize, ping, tools/list, tools/call), no SDK: the app bundle ships no `node_modules`. Shared by the server and the bridge. Packaged, it lives only in `Resources/mcp/` (extraResources), so `server.cjs` loads it from there. |
| HTTP server | `electron/mcp/server.cjs` | Streamable HTTP with JSON responses only (POST; GET/DELETE answer 405; notifications 202). Starts with the app. Holds the switch and token, the IPC to the page, and writing Claude Desktop's config. |
| stdio bridge | `electron/mcp/bridge.cjs` | Started by Claude as `ELECTRON_RUN_AS_NODE=1 <DigiDraw> <Resources>/mcp/bridge.cjs`, so users install nothing. Reads the token from `mcp.json` on every call. Opens the app with `open <bundle>` on the Mac and by running the executable elsewhere, then retries for 60 s. |
| Page side | `lib/mcp/tools.ts`, `useMcpBridge.ts`, `editorHandle.ts`, `documentHtml.ts`, `desktop.ts` | Calls run one at a time. |
| Settings | `components/screens/ClaudeSection.tsx` | Shown only when `window.digidrawDesktop.mcp` exists. |

**Settings file**: `<userData>/mcp.json` (`{ enabled, token, port }`, mode 0600), managed by the main process so the switch works before the page loads. A new token stops HTTP clients set up with the old one; the bridge reads the file each time, so stdio setups keep working.

**Security**: listens on `127.0.0.1` only. A request with an `Origin` header (any web page) or with a `Host` other than `127.0.0.1:38918` / `localhost:38918` (DNS rebinding) gets 403; a missing or wrong `Authorization: Bearer <token>` gets 401. While the switch is off, tool calls answer an error and touch nothing. Nothing deletes boards or documents; `delete_elements` is undoable in the editor.

**Claude Desktop's config**: `~/Library/Application Support/Claude/claude_desktop_config.json` on the Mac, `%APPDATA%\Claude\claude_desktop_config.json` on Windows. **Connect** keeps the other `mcpServers`, writes `digidraw` (command = this app's executable, args = the bridge, env `ELECTRON_RUN_AS_NODE=1`), saves the old file as `….digidraw-backup`, and refuses to touch a file that isn't valid JSON. Moving the app (another install folder) needs **Connect again**; the panel shows "Connected" only while the entry matches the running app.

## Tools

| Tool | What it does |
|---|---|
| `list_boards`, `read_board`, `snapshot_board` | Read. `read_board` lists slides (in `orderSlides` order) and elements with ids, and lists a shape's text as its `label`. `snapshot_board` returns a PNG of the board or of one slide (`exportToBlob`). |
| `create_board`, `open_board`, `rename_board` | Boards. Boards are never deleted. |
| `get_design_guide` | The brief DigiDraw gives its own AI: `buildSystemPrompt` (diagram; presentation = `withSlides(template, true)`) or `buildCoursePrompt`, plus the visual template list. Pictures (`visual` nodes) are left out. |
| `draw_diagram`, `create_presentation` | `sanitizeComposition` → `loadTemplateFonts` → `composeDiagram` → the editor's `insertElements`. Default templates: `skairo`, and `nidStrip` for presentations. |
| `write_course` | `sanitizeCourse` → `buildCourse` (handout, lesson or strip; right to left when the content has Arabic). |
| `list_templates`, `insert_template` | Board templates. They have no ids, so a template's id is a slug of its title, made unique in `TEMPLATES` order: renaming a template changes its id. |
| `add_elements` | Excalidraw element skeletons through `convertToExcalidrawElements` (`regenerateIds: false`, so Claude's ids bind arrows and stay editable; ids already on the board are refused; a frame at x or y 0 is moved to 1). Placed beside the content, or `as_given`. |
| `update_elements`, `delete_elements` | Allowed keys only (see `EDITABLE`). Moving a shape moves its label; moving a frame moves its children. Changed text is measured again with `restoreElements(…, { refreshDimensions: true, repairBindings: true })` together with its container. Deleting takes labels along, and the frame's children with `with_children`. |
| `list_documents`, `read_document`, `create_document`, `update_document` | Documents as HTML (`generateHTML` / `generateJSON` with the editor's extensions and a stand-in for its drawing node). Pictures stored as data URLs and drawings are sent as references (`src="digidraw-image:N"`, `<figure data-type="drawing" data-ref="N">`), which writing turns back into the originals. An open document is closed first (its own save would overwrite the change), then reopened. |

Edits go through the open editor (`waitForEditor`): the tool opens the board, which also ends a presentation (autosave is off while presenting), makes one undoable change, and autosave stores it. With no `board_id`, the board on screen is used, or a new board is made.

## Developing and testing

- `npm run dev`, then start Electron on a clean origin so your boards aren't touched: `DIGIDRAW_URL=http://127.0.0.1:3000 npx electron .` (`npm run desktop:dev` uses `localhost:3000`).
- In development the copied Claude Code command and the Claude Desktop entry point at `node_modules/electron` and add `DIGIDRAW_MCP_NO_LAUNCH=1`, because the bridge can't start a development app.
- Drive it like Claude does: spawn the bridge (`ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/Electron.app/Contents/MacOS/Electron electron/mcp/bridge.cjs`) and write newline-delimited JSON-RPC to it. Or POST to `http://127.0.0.1:38918/mcp` with the token from `mcp.json`.
- Check the packaged app as well (`npm run desktop:app`). Only there does the bridge run from `Resources/mcp/` and open the app by itself.
- A new tool needs its entry in `TOOLS` in `protocol.cjs` and its handler in `lib/mcp/tools.ts`.
- Not yet tested on Windows: the `%APPDATA%\Claude` path, starting `DigiDraw.exe` from the bridge, and stdio pipes with `ELECTRON_RUN_AS_NODE`.
