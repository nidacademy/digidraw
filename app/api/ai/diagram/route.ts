import { NextRequest, NextResponse } from 'next/server';
import { countNodes, LAYOUTS, sanitizeComposition, type CompEdge, type CompNode, type CompSection, type Composition } from '@/lib/composition';
import { buildSystemPrompt, getAiLanguage, getAiLength, LENGTH_TARGETS } from '@/lib/aiOptions';
import { getVisualTemplate, withSlides } from '@/lib/visualTemplates';
import { askChain, ProviderError, readProviders, textChain, TruncatedError, type TextProvider } from '@/lib/aiServer';

/**
 * Give up on one attempt after this long and try again. Gemini Flash-Lite
 * answers in seconds; other providers' models can take longer for a full board.
 */
const GEMINI_TIMEOUT_MS = 45_000;
const OTHER_TIMEOUT_MS = 90_000;

/** Compositions carry an analysis, a plan and details: Arabic is token-heavy, so allow room. */
const MAX_OUTPUT_TOKENS = 16_000;
/** Only ask for an expansion when the first answer came this fast, so the whole request stays under ~1.5 minutes. */
const EXPAND_BEFORE_MS = 50_000;
/** Auto switch: don't start another model or service after this long, so the dialog doesn't wait forever. */
const FIRST_ANSWER_BUDGET_MS = 150_000;

const statusOf = (error: unknown) => {
  const s = (error as { status?: unknown })?.status;
  return typeof s === 'number' ? s : undefined;
};

const ADD_SHAPE = `{"add":[{"section":"<existing section id>","nodes":[{"id":"","role":"","icon":"","label":"","detail":"","parent":""}]}],"sections":[{"id":"","icon":"","title":"","term":"","text":"","layout":"","nodes":[]}],"edges":[{"from":"","to":"","label":""}]}`;

/** First answer + the expansion's additions, as one raw composition for sanitizeComposition. */
function mergeAdditions(base: Composition, extra: unknown): Composition {
  const e = (extra && typeof extra === 'object' ? extra : {}) as { add?: unknown; sections?: unknown; edges?: unknown };
  const sections = base.sections.map(s => ({ ...s, nodes: [...s.nodes] }));
  for (const a of Array.isArray(e.add) ? e.add : []) {
    const sec = sections.find(s => s.id === (a as { section?: unknown })?.section);
    const nodes = (a as { nodes?: unknown })?.nodes;
    if (sec && Array.isArray(nodes)) sec.nodes.push(...(nodes as CompNode[]));
  }
  // Models sometimes send an existing section again as "new": merge it into that section.
  const same = (x?: string, y?: string) => !!x && !!y && x.trim().toLowerCase() === y.trim().toLowerCase();
  for (const raw of Array.isArray(e.sections) ? (e.sections as CompSection[]) : []) {
    if (!raw || typeof raw !== 'object') continue;
    const existing = sections.find(s => same(s.id, raw.id) || same(s.title, raw.title));
    if (existing) existing.nodes.push(...(Array.isArray(raw.nodes) ? raw.nodes : []));
    else sections.push(raw);
  }
  return { ...base, sections, edges: [...base.edges, ...(Array.isArray(e.edges) ? (e.edges as CompEdge[]) : [])] };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = body?.prompt;
    const picked = getVisualTemplate(body?.template);
    // "Make slides" switch; older clients don't send it and get the template's own format.
    const template = typeof body?.slides === 'boolean' ? withSlides(picked, body.slides) : picked;
    const language = getAiLanguage(body?.language);
    const length = getAiLength(body?.length);
    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }
    // The chosen service first; with auto switch, the other models and services after it.
    const chain = textChain(readProviders(body));
    const images = body?.images === true;
    // Documents' "Turn into a diagram": draw the selected text as it is, maybe as one kind of diagram.
    const fromText = body?.fromText === true ? { layout: LAYOUTS.find(l => l === body?.layout) } : undefined;
    const system = buildSystemPrompt(template, language, length, { images, fromText });
    const timeoutFor = (p: TextProvider) => (p.id === 'gemini' ? GEMINI_TIMEOUT_MS : OTHER_TIMEOUT_MS);

    const started = Date.now();
    const description = prompt.slice(0, 4000);
    // Busy models, cut-off answers and invalid JSON move on to the next model or service.
    const answer = await askChain(chain, {
      system,
      user: description,
      maxTokens: MAX_OUTPUT_TOKENS,
      timeoutFor,
      deadline: started + FIRST_ANSWER_BUDGET_MS,
    });
    let parsed = answer.json;

    // Flash-Lite writes far less than the Length asks for, and asked to rewrite
    // the whole diagram bigger it stops at about the same size. So when an answer
    // falls short, ask only for the ADDITIONS and merge them into the first answer.
    const target = LENGTH_TARGETS[length];
    const first = sanitizeComposition(parsed);
    const firstCount = countNodes(first);
    let expanded: number | undefined;
    // Text from a document is drawn at its own size: no expansion.
    if (!fromText && firstCount > 0 && firstCount < target.min && Date.now() - started < EXPAND_BEFORE_MS) {
      try {
        // The expansion starts with whoever answered (same style), and may still switch.
        const { json: extra } = await askChain([answer.provider, ...chain.filter(p => p !== answer.provider)], {
          system,
          maxTokens: MAX_OUTPUT_TOKENS,
          timeoutFor,
          tries: 2,
          user: `${description}

---
This board (JSON below) is TOO SHORT: ${firstCount} nodes in ${first.sections.length} sections. The DENSITY rule asks for ${target.sections} sections and ${target.nodes} nodes.
Do NOT repeat the board. Answer ONLY with what to ADD, in this JSON shape:
${ADD_SHAPE}
- "add": for EVERY existing section (its id), 3–5 NEW nodes that are missing (same layout logic: parents for trees, order for flows), each with icon and detail.
- "sections": ${first.sections.length < 6 ? '2–3' : '1–2'} NEW sections on important aspects the board does not cover yet (examples, tools, mistakes, tips, comparison…), 5–8 nodes each, other layouts than the existing ones where it fits.
- "edges": the links the new nodes need (ids may point to existing nodes).
New ids must not reuse existing ones.

${JSON.stringify(first)}`,
        });
        const merged = sanitizeComposition(mergeAdditions(first, extra));
        expanded = countNodes(merged);
        if (expanded > firstCount) parsed = merged;
      } catch (error) {
        // Keep the first answer: a short diagram beats an error.
        console.error('AI expansion failed:', error instanceof Error ? error.message : error);
      }
    }

    const composition = sanitizeComposition(parsed);
    if (!countNodes(composition) && !composition.sections.some(sec => sec.text)) {
      return NextResponse.json({ error: 'No diagram could be generated. Try a more specific description.' }, { status: 422 });
    }
    // The model's plan is returned for debugging; the dialog ignores it.
    const modelPlan = (parsed as { plan?: unknown })?.plan;
    return NextResponse.json({
      ...composition,
      plan: typeof modelPlan === 'string' ? modelPlan : undefined,
      // Debugging: node count of the first answer and of the expansion, when one was asked for.
      sizes: { first: firstCount, expanded },
      // Debugging: which service and model wrote it (auto switch may have moved on).
      answeredBy: { provider: answer.provider.name, model: answer.model, switched: answer.switched },
    });
  } catch (error: unknown) {
    console.error('AI diagram generation error:', error);
    const code = statusOf(error);
    const message = error instanceof Error ? error.message : '';
    const friendly =
      code === 503 || code === 429
        ? `The AI services are busy right now (${message}). Please try again in a moment, or add another service in Settings → AI integration.`
        : error instanceof TruncatedError
          ? 'The AI got stuck writing this one. Please try again or rephrase the description.'
          : error instanceof ProviderError
            ? message
            : message || 'Something went wrong while generating the diagram.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
