/**
 * DigiDraw's MCP server: the protocol side, shared by the app (electron/mcp/server.cjs,
 * over HTTP) and the stdio bridge Claude Desktop starts (electron/mcp/bridge.cjs).
 *
 * Hand-written JSON-RPC instead of the MCP SDK: the app bundle ships no
 * node_modules, and the bridge runs from the app's Resources folder with
 * Electron's own Node. Only what a tool server needs: initialize, ping,
 * tools/list and tools/call. The tools themselves run in the app's page
 * (lib/mcp/tools.ts), which holds the boards and documents.
 */

const SERVER_INFO = { name: 'digidraw', title: 'DigiDraw AI Whiteboard', version: '1' };
const PORT = 38918;
const HOST = '127.0.0.1';
/** Newest first. A client asking for one of these gets it; any other gets the first. */
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const INSTRUCTIONS = `DigiDraw is the user's whiteboard app: boards (an infinite canvas of shapes, text, arrows and frames), presentations (frames are slides), courses and documents.
How to make good work with it:
- Diagrams, presentations and courses are DESIGNED by DigiDraw: you write the content as JSON and the app lays it out in one of its visual templates. Call get_design_guide first: it gives the exact JSON shape, the templates and the writing rules. Then call draw_diagram, create_presentation or write_course.
- After drawing, call snapshot_board to see the result, and fix what looks wrong (update_elements, delete_elements, or draw again).
- read_board lists a board's elements with their ids; use those ids to edit. add_elements draws free shapes, text and arrows when no template fits.
- Every change is shown live in the app window and is undoable there (Cmd/Ctrl+Z). Write in the user's language; Arabic is fully supported (right to left).`;

/* ---------------------------------- tools --------------------------------- */

const boardId = {
  type: 'string',
  description: 'The board id from list_boards. Omit to use the board open in the app (a new board is made if none is open).',
};
const LANGUAGE = { type: 'string', enum: ['auto', 'en', 'ar', 'fr', 'es'], description: 'Language of the content. Default auto.' };

const compositionSchema = {
  type: 'object',
  description: 'The diagram content. The exact shape and rules are in get_design_guide (kind "diagram").',
  properties: {
    title: { type: 'string' },
    kicker: { type: 'string' },
    subtitle: { type: 'string' },
    arrangement: { type: 'string', enum: ['stack', 'row', 'grid', 'flow', 'hub'] },
    sections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          term: { type: 'string' },
          text: { type: 'string' },
          icon: { type: 'string' },
          layout: { type: 'string', enum: ['flow', 'tree', 'mindmap', 'radial', 'cycle', 'timeline', 'compare', 'cards', 'network'] },
          direction: { type: 'string', enum: ['horizontal', 'vertical'] },
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                role: { type: 'string' },
                label: { type: 'string' },
                detail: { type: 'string' },
                icon: { type: 'string' },
                parent: { type: 'string' },
                value: { type: 'number' },
              },
              required: ['id', 'role', 'label'],
            },
          },
        },
        required: ['layout', 'nodes'],
      },
    },
    edges: {
      type: 'array',
      items: {
        type: 'object',
        properties: { from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' }, dashed: { type: 'boolean' } },
        required: ['from', 'to'],
      },
    },
    takeaway: { type: 'string' },
  },
  required: ['title', 'sections'],
};

const readOnly = { readOnlyHint: true, openWorldHint: false };
const edits = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };

const TOOLS = [
  {
    name: 'list_boards',
    title: 'List boards',
    description: 'Lists the whiteboards in DigiDraw (newest first) with their ids, titles, element and slide counts, and which one is open.',
    inputSchema: { type: 'object', properties: {} },
    annotations: readOnly,
  },
  {
    name: 'read_board',
    title: 'Read a board',
    description:
      'Reads a board: its slides (frames, in presentation order) and its elements with ids, type, position, size, text, colours, frame and arrow bindings. Use the ids with update_elements and delete_elements.',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        frame_id: { type: 'string', description: 'Only the elements inside this frame (slide).' },
      },
    },
    annotations: readOnly,
  },
  {
    name: 'snapshot_board',
    title: 'Look at a board',
    description: 'A PNG picture of the whole board, or of one slide (frame), so you can check how it looks.',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        frame_id: { type: 'string', description: 'Picture only this frame (slide).' },
        slide: { type: 'integer', minimum: 1, description: 'Picture only this slide number (1 = first slide in presentation order).' },
        max_size: { type: 'integer', minimum: 200, maximum: 2400, description: 'Longest side in pixels. Default 1400.' },
      },
    },
    annotations: readOnly,
  },
  {
    name: 'create_board',
    title: 'New board',
    description: 'Makes a new empty board and opens it in the app.',
    inputSchema: { type: 'object', properties: { title: { type: 'string' } }, required: ['title'] },
    annotations: edits,
  },
  {
    name: 'open_board',
    title: 'Open a board',
    description: 'Opens a board in the app window.',
    inputSchema: { type: 'object', properties: { board_id: { type: 'string' } }, required: ['board_id'] },
    annotations: { ...edits, idempotentHint: true },
  },
  {
    name: 'rename_board',
    title: 'Rename a board',
    description: 'Changes a board title.',
    inputSchema: { type: 'object', properties: { board_id: { type: 'string' }, title: { type: 'string' } }, required: ['board_id', 'title'] },
    annotations: { ...edits, idempotentHint: true },
  },
  {
    name: 'get_design_guide',
    title: 'Design guide',
    description:
      'The rules and JSON shape DigiDraw uses to design diagrams, presentations and courses, and the list of visual templates. Read it before draw_diagram, create_presentation or write_course.',
    inputSchema: {
      type: 'object',
      properties: {
        kind: { type: 'string', enum: ['diagram', 'presentation', 'course'], description: 'What you are about to make.' },
        template: { type: 'string', description: 'Visual template id for a diagram or presentation (the guide lists them). Default "skairo" (DigiDraw Clean).' },
        course_kind: {
          type: 'string',
          enum: ['handout', 'lesson', 'strip'],
          description: 'For kind "course": handout (video course handout pages), lesson (tall lesson page) or strip (numbered course slides).',
        },
        language: LANGUAGE,
        length: { type: 'string', enum: ['short', 'standard', 'detailed'], description: 'How much content. Default standard.' },
      },
      required: ['kind'],
    },
    annotations: readOnly,
  },
  {
    name: 'draw_diagram',
    title: 'Draw a diagram',
    description:
      'Draws a diagram (flowchart, mind map, tree, timeline, cycle, comparison, cards, network…) from your composition JSON, designed by a DigiDraw visual template, beside the content already on the board. Follow get_design_guide.',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        template: { type: 'string', description: 'Visual template id from get_design_guide. Default "skairo".' },
        composition: compositionSchema,
        language: LANGUAGE,
      },
      required: ['composition'],
    },
    annotations: edits,
  },
  {
    name: 'create_presentation',
    title: 'Create a presentation',
    description:
      'Creates a slide deck: each composition section becomes one 16:9 slide (frame) after a title slide with the agenda, designed by a visual template. Press Present in the app to show it. Follow get_design_guide with kind "presentation".',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        template: { type: 'string', description: 'Visual template id. Default "nidStrip" (Course Slides).' },
        composition: compositionSchema,
        language: LANGUAGE,
      },
      required: ['composition'],
    },
    annotations: edits,
  },
  {
    name: 'write_course',
    title: 'Write a course',
    description:
      'Draws a course from your content in DigiDraw\'s course style: "handout" (video course handout pages), "lesson" (a tall lesson page) or "strip" (numbered course slides). The content JSON shape is in get_design_guide (kind "course").',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        course_kind: { type: 'string', enum: ['handout', 'lesson', 'strip'] },
        content: { type: 'object', description: 'The course content, in the JSON shape get_design_guide gives for this course_kind.' },
      },
      required: ['course_kind', 'content'],
    },
    annotations: edits,
  },
  {
    name: 'list_templates',
    title: 'List board templates',
    description: 'Lists the ready-made board templates (frameworks, diagrams, explainers, course pages…) with ids, categories and descriptions.',
    inputSchema: { type: 'object', properties: { category: { type: 'string', description: 'Only this category.' }, search: { type: 'string' } } },
    annotations: readOnly,
  },
  {
    name: 'insert_template',
    title: 'Insert a template',
    description: 'Adds a board template beside the board content. Edit its texts afterwards with read_board and update_elements.',
    inputSchema: { type: 'object', properties: { board_id: boardId, template_id: { type: 'string' } }, required: ['template_id'] },
    annotations: edits,
  },
  {
    name: 'add_elements',
    title: 'Add shapes, text and arrows',
    description: `Draws free elements, in Excalidraw "element skeleton" form. Each item: {type: "rectangle"|"ellipse"|"diamond"|"text"|"arrow"|"line"|"frame", x, y, width?, height?, id?, strokeColor?, backgroundColor?, fillStyle? ("solid"|"hachure"), strokeWidth?, strokeStyle? ("solid"|"dashed"|"dotted"), roundness? ({type:3}), opacity?}.
Text: {type:"text", x, y, text, fontSize?, fontFamily? (5 hand-drawn, 6 Nunito, 8 code), textAlign?, strokeColor?}. A label inside a shape: add label: {text, fontSize?, strokeColor?} to the shape.
Arrow: {type:"arrow", x, y, start: {id: "<shape id>"}, end: {id: "<shape id>"}, label?: {text}} binds both ends (give the shapes ids in the same call), or points: [[0,0],[dx,dy]].
Frame (a slide): {type:"frame", x, y, width, height, name, children: ["ids…"]}; never put a frame at x 0 or y 0.
Colours as hex. By default the group is placed beside the existing content; position "as_given" keeps your coordinates.`,
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        elements: { type: 'array', items: { type: 'object' } },
        position: { type: 'string', enum: ['beside', 'as_given'], description: 'Default beside.' },
      },
      required: ['elements'],
    },
    annotations: edits,
  },
  {
    name: 'update_elements',
    title: 'Edit elements',
    description:
      'Changes elements by id (ids from read_board): text, x, y, width, height, angle, strokeColor, backgroundColor, fillStyle, strokeWidth, strokeStyle, opacity, fontSize, textAlign, name (frames), locked. Changing a shape\'s text label: update its bound text element (its id is in the shape\'s "label").',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        updates: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] } },
      },
      required: ['updates'],
    },
    annotations: { ...edits, idempotentHint: true },
  },
  {
    name: 'delete_elements',
    title: 'Delete elements',
    description: 'Deletes elements by id, with their text labels. A frame id with with_children true deletes the whole slide. Undoable in the app.',
    inputSchema: {
      type: 'object',
      properties: {
        board_id: boardId,
        ids: { type: 'array', items: { type: 'string' } },
        with_children: { type: 'boolean', description: 'For frames: also delete what is inside. Default false.' },
      },
      required: ['ids'],
    },
    annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  },
  {
    name: 'list_documents',
    title: 'List documents',
    description: 'Lists the documents (word processor) with ids, titles, word counts and previews.',
    inputSchema: { type: 'object', properties: { search: { type: 'string' } } },
    annotations: readOnly,
  },
  {
    name: 'read_document',
    title: 'Read a document',
    description: 'Reads a document as HTML.',
    inputSchema: { type: 'object', properties: { document_id: { type: 'string' } }, required: ['document_id'] },
    annotations: readOnly,
  },
  {
    name: 'create_document',
    title: 'New document',
    description:
      'Creates a document from HTML and opens it. Supported: h1–h3, p, strong, em, u, s, mark, a, ul/ol/li, ul data-type="taskList" with li data-type="taskItem" data-checked, blockquote, pre/code, hr, table/tr/th/td, img (https or data URL), and text-align styles. Each paragraph takes its own direction (Arabic is right to left).',
    inputSchema: { type: 'object', properties: { title: { type: 'string' }, html: { type: 'string' } }, required: ['title', 'html'] },
    annotations: edits,
  },
  {
    name: 'update_document',
    title: 'Edit a document',
    description: 'Replaces a document\'s content with new HTML (same tags as create_document), appends HTML at its end, and/or renames it. Read it first to keep what should stay.',
    inputSchema: {
      type: 'object',
      properties: {
        document_id: { type: 'string' },
        html: { type: 'string' },
        mode: { type: 'string', enum: ['replace', 'append'], description: 'Default replace.' },
        title: { type: 'string' },
      },
      required: ['document_id'],
    },
    annotations: edits,
  },
];

const TOOL_NAMES = new Set(TOOLS.map(t => t.name));

/* -------------------------------- JSON-RPC -------------------------------- */

const result = (id, value) => ({ jsonrpc: '2.0', id, result: value });
const failure = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

/** What a tool's answer from the page becomes: MCP content blocks. */
function toolContent(answer) {
  const content = [];
  if (answer && typeof answer === 'object') {
    if (typeof answer.text === 'string' && answer.text) content.push({ type: 'text', text: answer.text });
    if (answer.json !== undefined) content.push({ type: 'text', text: JSON.stringify(answer.json, null, 1) });
    if (answer.image && typeof answer.image.data === 'string') {
      content.push({ type: 'image', data: answer.image.data, mimeType: answer.image.mimeType || 'image/png' });
    }
  }
  if (!content.length) content.push({ type: 'text', text: 'Done.' });
  return content;
}

/**
 * Answers one JSON-RPC message. Returns the response, or null for a notification.
 * `callTool(name, args)` resolves to the page's answer ({ text?, json?, image? })
 * or throws an Error whose message is shown to the model.
 */
async function handleMessage(message, { callTool }) {
  if (!message || typeof message !== 'object' || message.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return failure(message?.id, -32600, 'Invalid request');
  }
  const { id, method, params } = message;
  const isNotification = id === undefined || id === null;
  if (isNotification) return null; // notifications/initialized, cancelled…

  switch (method) {
    case 'initialize': {
      const asked = params?.protocolVersion;
      return result(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return result(id, {});
    case 'tools/list':
      return result(id, { tools: TOOLS });
    case 'tools/call': {
      const name = params?.name;
      if (!TOOL_NAMES.has(name)) return failure(id, -32602, `Unknown tool: ${name}`);
      const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};
      try {
        return result(id, { content: toolContent(await callTool(name, args)) });
      } catch (error) {
        const text = error instanceof Error ? error.message : String(error);
        return result(id, { content: [{ type: 'text', text }], isError: true });
      }
    }
    default:
      return failure(id, -32601, `Method not found: ${method}`);
  }
}

module.exports = { SERVER_INFO, PORT, HOST, TOOLS, handleMessage, failure };
