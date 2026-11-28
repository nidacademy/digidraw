import { NextRequest, NextResponse } from 'next/server';
import { getAiLanguage } from '@/lib/aiOptions';
import { askChain, ProviderError, readProviders, textChain, TruncatedError, type TextProvider } from '@/lib/aiServer';
import { buildFillPrompt, readGroups, sanitizeFill } from '@/lib/templateFill';

/**
 * Writes a library template's text slots about the user's subject (see
 * lib/templateFill.ts). The answer is id → text; the dialog puts the texts
 * back into the template's own elements.
 */
const GEMINI_TIMEOUT_MS = 60_000;
const OTHER_TIMEOUT_MS = 120_000;
/** Big templates (a course handout) have ~150 slots of Arabic text. */
const MAX_OUTPUT_TOKENS = 16_000;
const BUDGET_MS = 170_000;

const statusOf = (error: unknown) => {
  const s = (error as { status?: unknown })?.status;
  return typeof s === 'number' ? s : undefined;
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
    if (!prompt) return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    const t = body?.template ?? {};
    const info = {
      title: typeof t.title === 'string' ? t.title.slice(0, 120) : 'Template',
      category: typeof t.category === 'string' ? t.category.slice(0, 80) : '',
      description: typeof t.description === 'string' ? t.description.slice(0, 600) : '',
    };
    const groups = readGroups(body?.groups);
    if (!groups.length) return NextResponse.json({ error: 'This template has no text to fill.' }, { status: 400 });
    const total = groups.reduce((n, g) => n + g.slots.length, 0);

    const chain = textChain(readProviders(body));
    const timeoutFor = (p: TextProvider) => (p.id === 'gemini' ? GEMINI_TIMEOUT_MS : OTHER_TIMEOUT_MS);
    const answer = await askChain(chain, {
      system: buildFillPrompt(info, getAiLanguage(body?.language)),
      user: `SUBJECT:\n${prompt}\n\nSLOTS (${total}, answer every id):\n${JSON.stringify(groups)}`,
      maxTokens: MAX_OUTPUT_TOKENS,
      timeoutFor,
      deadline: Date.now() + BUDGET_MS,
    });
    const slots = sanitizeFill(answer.json, groups);
    const filled = Object.keys(slots).length;
    if (!filled) return NextResponse.json({ error: 'The AI did not fill the template. Please try again.' }, { status: 422 });
    return NextResponse.json({
      slots,
      // Debugging: how many slots came back, and who wrote them.
      filled: { answered: filled, asked: total },
      answeredBy: { provider: answer.provider.name, model: answer.model, switched: answer.switched },
    });
  } catch (error: unknown) {
    console.error('AI template fill error:', error);
    const code = statusOf(error);
    const message = error instanceof Error ? error.message : '';
    const friendly =
      code === 503 || code === 429
        ? `The AI services are busy right now (${message}). Please try again in a moment, or add another service in Settings → AI integration.`
        : error instanceof TruncatedError
          ? 'The AI got stuck writing this one. Please try again or rephrase the description.'
          : error instanceof ProviderError
            ? message
            : message || 'Something went wrong while filling the template.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
