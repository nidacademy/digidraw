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
import { askJson, ProviderError, textProvider, TruncatedError } from '@/lib/aiServer';
import type { ProviderRequest } from '@/lib/aiProviders';

/** AI Pen: write a few blocks of text for one place on the board. Short answers, so short cut-offs. */
const GEMINI_TIMEOUT_MS = 30_000;
const OTHER_TIMEOUT_MS = 60_000;
const MAX_OUTPUT_TOKENS = 8_000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pen = readPenRequest(body);
    if (!pen) return NextResponse.json({ error: 'Write what the pen should do.' }, { status: 400 });

    const p: ProviderRequest = body?.provider && typeof body.provider === 'object' ? body.provider : { id: 'gemini' };
    const provider = textProvider({
      id: String(p.id ?? 'gemini'),
      apiKey: typeof p.apiKey === 'string' ? p.apiKey.trim() : undefined,
      model: typeof p.model === 'string' ? p.model.trim().slice(0, 120) : undefined,
    });

    const system = buildPenSystemPrompt(pen);
    const user = buildPenUserPrompt(pen);
    const timeoutMs = provider.id === 'gemini' ? GEMINI_TIMEOUT_MS : OTHER_TIMEOUT_MS;
    const started = Date.now();
    const answer = await askJson(provider, { system, user, maxTokens: MAX_OUTPUT_TOKENS, timeoutMs });
    let blocks = sanitizePenBlocks(answer);
    if (!blocks.length) {
      return NextResponse.json({ error: 'The AI wrote nothing usable. Try rephrasing the prompt.' }, { status: 422 });
    }

    // Light models write well under the asked length. New content that falls far
    // short gets one more try, told how long it was and how long it must be.
    const action = resolveAction(pen, answer);
    const target = penLengthWords(pen.length);
    const got = countBlockWords(blocks);
    let expanded: number | undefined;
    if (action === 'add' && got < target * 0.8 && Date.now() - started < 25_000) {
      try {
        // Asked to rewrite it longer, light models return about the same size; asked
        // for ADDITIONS only, they add real content (same lesson as the diagram expansion).
        const missing = target - got;
        const again = await askJson(provider, {
          system,
          user: `${user}

---
You already wrote the content below (${got} words). It is TOO SHORT: the required LENGTH is about ${target} words, so about ${missing} words are missing.
Do NOT repeat or rewrite it. Answer ONLY with NEW blocks to APPEND after it, about ${missing} words in total: aspects it does not cover yet (more detail on how it works, types or parts, a second example, common mistakes, why it matters in practice…), as paragraph blocks (or the same block types it uses). Same language. JSON: {"action":"add","blocks":[…]}

${JSON.stringify({ blocks })}`,
          maxTokens: MAX_OUTPUT_TOKENS,
          timeoutMs,
          tries: 2,
        });
        const longer = [...blocks, ...sanitizePenBlocks(again).filter(b => b.type !== 'heading' || blocks.every(x => x.type !== 'heading'))];
        expanded = countBlockWords(longer);
        if (expanded > got) blocks = longer;
      } catch (error) {
        // Keep the first answer: short beats an error.
        console.error('AI pen expansion failed:', error instanceof Error ? error.message : error);
      }
    }
    // `words` is for debugging: the first answer's length and the retry's, when there was one.
    return NextResponse.json({ action, blocks, words: { target, first: got, expanded } });
  } catch (error: unknown) {
    console.error('AI pen error:', error);
    const s = (error as { status?: unknown })?.status;
    const code = typeof s === 'number' ? s : undefined;
    const message = error instanceof Error ? error.message : '';
    const friendly =
      code === 503 || code === 429
        ? `The AI service is busy right now (${message}). Please try again in a moment.`
        : error instanceof TruncatedError
          ? 'The AI got stuck on this one. Please try again.'
          : error instanceof ProviderError
            ? message
            : message || 'Something went wrong while writing.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
