import { NextRequest, NextResponse } from 'next/server';
import {
  buildPenSystemPrompt,
  buildPenUserPrompt,
  countBlockWords,
  penLengthWords,
  readPenRequest,
  resolveAction,
  sanitizePenBlocks,
} from '@/lib/aiPen';
import { askChain, ProviderError, readProviders, textChain, TruncatedError, type TextProvider } from '@/lib/aiServer';

/**
 * AI Pen (board): a few blocks for one place, so short cut-offs. Documents ask
 * for long, detailed text (up to ~1,500 words, more in Arabic tokens), so they
 * get more tokens, more time and up to two "add what's missing" rounds.
 */
/** A closing section's heading (English, Arabic, French, Spanish): additions go before it. */
const CLOSING = /\b(conclusions?|summary|wrap[- ]?up|final thoughts|takeaways?|résumé|conclusión|resumen)\b|خاتمة|الخاتمة|خلاصة|الخلاصة|ملخص|الملخص|استنتاج/i;

/** Additions to a document go before its closing section, so the conclusion stays last. */
function appendBeforeClosing<T extends { type: string; text?: string }>(blocks: T[], extra: T[]): T[] {
  let last = -1;
  blocks.forEach((b, i) => {
    if (b.type === 'heading') last = i;
  });
  if (last < 0 || !CLOSING.test(blocks[last].text ?? '')) return [...blocks, ...extra];
  return [...blocks.slice(0, last), ...extra, ...blocks.slice(last)];
}

const LIMITS = {
  board: { gemini: 30_000, other: 60_000, tokens: 8_000, budget: 90_000, expandBefore: 25_000, rounds: 1 },
  document: { gemini: 75_000, other: 150_000, tokens: 24_000, budget: 160_000, expandBefore: 110_000, rounds: 2 },
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pen = readPenRequest(body);
    if (!pen) return NextResponse.json({ error: 'Write what the pen should do.' }, { status: 400 });

    // The chosen service first; with auto switch, the other models and services after it.
    const chain = textChain(readProviders(body));

    const lim = LIMITS[pen.surface];
    const system = buildPenSystemPrompt(pen);
    const user = buildPenUserPrompt(pen);
    const timeoutFor = (p: TextProvider) => (p.id === 'gemini' ? lim.gemini : lim.other);
    const started = Date.now();
    const first = await askChain(chain, { system, user, maxTokens: lim.tokens, timeoutFor, deadline: started + lim.budget });
    const answer = first.json;
    let blocks = sanitizePenBlocks(answer, pen.surface);
    if (!blocks.length) {
      return NextResponse.json({ error: 'The AI wrote nothing usable. Try rephrasing the prompt.' }, { status: 422 });
    }

    // Light models write well under the asked length. New content that falls far
    // short gets one more try, told how long it was and how long it must be.
    const action = resolveAction(pen, answer);
    const doc = pen.surface === 'document';
    const target = penLengthWords(pen.length, pen.surface);
    const got = countBlockWords(blocks);
    let expanded: number | undefined;
    for (let round = 0; round < lim.rounds && action === 'add'; round++) {
      const have = countBlockWords(blocks);
      if (have >= target * 0.8 || Date.now() - started > lim.expandBefore) break;
      try {
        // Asked to rewrite it longer, light models return about the same size; asked
        // for ADDITIONS only, they add real content (same lesson as the diagram expansion).
        const missing = target - have;
        const { json: again } = await askChain([first.provider, ...chain.filter(p => p !== first.provider)], {
          system,
          user: `${user}

---
You already wrote the content below (${have} words). It is TOO SHORT: the required LENGTH is about ${target} words, so about ${missing} words are missing.
Do NOT repeat or rewrite it. Answer ONLY with NEW blocks to APPEND after it, about ${missing} words in total: aspects it does not cover yet (more detail on how it works, types or parts, a second example, common mistakes, why it matters in practice…), ${
            doc
              ? 'as new sections (a heading block, then detailed paragraphs or lists) that continue the document. They are placed before its conclusion, so do not write another introduction or conclusion'
              : 'as paragraph blocks (or the same block types it uses)'
          }. Same language. JSON: {"action":"add","blocks":[…]}

${JSON.stringify({ blocks })}`,
          maxTokens: lim.tokens,
          timeoutFor,
          // A document's additions are worth one more try when a model is busy.
          tries: doc ? 3 : 2,
        });
        // The board keeps one heading; a document may add new sections.
        const extra = sanitizePenBlocks(again, pen.surface).filter(b => doc || b.type !== 'heading' || blocks.every(x => x.type !== 'heading'));
        const longer = doc ? appendBeforeClosing(blocks, extra) : [...blocks, ...extra];
        const total = countBlockWords(longer);
        if (total <= have) break;
        blocks = longer;
        expanded = total;
      } catch (error) {
        // Keep what there is: short beats an error.
        console.error('AI pen expansion failed:', error instanceof Error ? error.message : error);
        break;
      }
    }
    // `words` is for debugging: the first answer's length and the retry's, when there was one.
    return NextResponse.json({
      action,
      blocks,
      words: { target, first: got, expanded },
      answeredBy: { provider: first.provider.name, model: first.model, switched: first.switched },
    });
  } catch (error: unknown) {
    console.error('AI pen error:', error);
    const s = (error as { status?: unknown })?.status;
    const code = typeof s === 'number' ? s : undefined;
    const message = error instanceof Error ? error.message : '';
    const friendly =
      code === 503 || code === 429
        ? `The AI services are busy right now (${message}). Please try again in a moment, or add another service in Settings → AI integration.`
        : error instanceof TruncatedError
          ? 'The AI got stuck on this one. Please try again.'
          : error instanceof ProviderError
            ? message
            : message || 'Something went wrong while writing.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
