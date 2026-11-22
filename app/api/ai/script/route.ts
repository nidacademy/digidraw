import { NextRequest, NextResponse } from 'next/server';
import {
  buildScriptExpandPrompt,
  buildScriptSystemPrompt,
  buildScriptUserPrompt,
  cleanSpoken,
  readScriptRequest,
  sanitizeGuide,
  sanitizeNotes,
  sanitizeStoryboard,
  targetWords,
  words,
} from '@/lib/aiScript';
import { askJson, ProviderError, textProvider, TruncatedError } from '@/lib/aiServer';
import type { ProviderRequest } from '@/lib/aiProviders';

/** AI Script: speaker notes for slides, a storyboard from a topic, or a style guide from sample scripts. */
const GEMINI_TIMEOUT_MS = 45_000;
const OTHER_TIMEOUT_MS = 90_000;
const MAX_OUTPUT_TOKENS = 12_000;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const r = readScriptRequest(body);
    if (!r) return NextResponse.json({ error: 'Nothing to write from: add slides, a topic or longer sample scripts.' }, { status: 400 });

    const p: ProviderRequest = body?.provider && typeof body.provider === 'object' ? body.provider : { id: 'gemini' };
    const provider = textProvider({
      id: String(p.id ?? 'gemini'),
      apiKey: typeof p.apiKey === 'string' ? p.apiKey.trim() : undefined,
      model: typeof p.model === 'string' ? p.model.trim().slice(0, 120) : undefined,
    });
    const timeoutMs = provider.id === 'gemini' ? GEMINI_TIMEOUT_MS : OTHER_TIMEOUT_MS;
    const system = buildScriptSystemPrompt(r);
    const user = buildScriptUserPrompt(r);
    const started = Date.now();
    const answer = await askJson(provider, { system, user, maxTokens: MAX_OUTPUT_TOKENS, timeoutMs });

    if (r.mode === 'style') {
      const guide = sanitizeGuide(answer);
      if (!guide) return NextResponse.json({ error: 'The AI wrote no style guide. Try again with longer samples.' }, { status: 422 });
      return NextResponse.json({ guide });
    }

    const target = targetWords(r);
    // Light models write well under the asked length; a far-too-short answer gets
    // one request for ADDITIONS only (asked to rewrite longer, they return about the same).
    const tooShort = (got: number) => got < target * 0.85 && Date.now() - started < 40_000;

    if (r.mode === 'storyboard') {
      const board = sanitizeStoryboard(answer, r.topic.slice(0, 60));
      if (!board.scenes.length) return NextResponse.json({ error: 'The AI wrote no scenes. Try rephrasing the topic.' }, { status: 422 });
      const first = board.scenes.reduce((n, s) => n + words(s.narration), 0);
      if (tooShort(first)) {
        try {
          const more = (await askJson(provider, { system, user: buildScriptExpandPrompt(r, first, board), maxTokens: MAX_OUTPUT_TOKENS, timeoutMs, tries: 2 })) as { add?: unknown };
          for (const a of Array.isArray(more?.add) ? more.add : []) {
            const o = (a ?? {}) as Record<string, unknown>;
            const scene = board.scenes[Number(o.index)];
            const extra = cleanSpoken(o.text, 1000);
            if (scene && extra) scene.narration = `${scene.narration} ${extra}`;
          }
        } catch (error) {
          console.error('AI storyboard expansion failed:', error instanceof Error ? error.message : error);
        }
      }
      const total = board.scenes.reduce((n, s) => n + words(s.narration), 0);
      return NextResponse.json({ storyboard: board, words: { target, first, expanded: total > first ? total : undefined } });
    }

    const notes = sanitizeNotes(answer, r.slides);
    if (!notes.length) return NextResponse.json({ error: 'The AI wrote no notes. Please try again.' }, { status: 422 });
    const first = notes.reduce((n, x) => n + words(x.text), 0);
    if (tooShort(first)) {
      try {
        const more = (await askJson(provider, { system, user: buildScriptExpandPrompt(r, first, { notes }), maxTokens: MAX_OUTPUT_TOKENS, timeoutMs, tries: 2 })) as { add?: unknown };
        for (const a of Array.isArray(more?.add) ? more.add : []) {
          const o = (a ?? {}) as Record<string, unknown>;
          const note = notes.find(n => n.id === o.id);
          const extra = cleanSpoken(o.text, 1500);
          if (note && extra) note.text = `${note.text} ${extra}`;
        }
      } catch (error) {
        console.error('AI notes expansion failed:', error instanceof Error ? error.message : error);
      }
    }
    const total = notes.reduce((n, x) => n + words(x.text), 0);
    // `words` is for debugging: target, first answer, after the additions.
    return NextResponse.json({ notes, words: { target, first, expanded: total > first ? total : undefined } });
  } catch (error: unknown) {
    console.error('AI script error:', error);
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
            : message || 'Something went wrong while writing the script.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
