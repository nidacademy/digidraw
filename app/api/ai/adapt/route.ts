import { NextRequest, NextResponse } from 'next/server';
import { getAiLanguage, getAiLength, isRtl } from '@/lib/aiOptions';
import { askChain, ProviderError, readProviders, textChain, TruncatedError, type TextProvider } from '@/lib/aiServer';
import { buildAdaptPrompt, readOutline, sanitizeAdapt } from '@/lib/templateAdaptPrompt';

/**
 * Plans and writes a library template about the user's subject (see
 * lib/templateAdaptPrompt.ts): the browser sends the template's outline (page
 * types, fixed texts, lists), the model answers with the pages, the length of
 * every list and all the texts; the browser rebuilds the template to that plan.
 */
const GEMINI_TIMEOUT_MS = 75_000;
const OTHER_TIMEOUT_MS = 150_000;
const MAX_OUTPUT_TOKENS = 20_000;
const BUDGET_MS = 200_000;

const statusOf = (error: unknown) => {
  const s = (error as { status?: unknown })?.status;
  return typeof s === 'number' ? s : undefined;
};

/** The answer language, stated in the request: the samples' language pulls Flash-Lite otherwise. */
function answerLanguage(language: string, prompt: string) {
  const names: Record<string, string> = { en: 'English', ar: 'Arabic', fr: 'French', es: 'Spanish' };
  if (names[language]) return names[language];
  return /[؀-ۿ]/.test(prompt) ? 'Arabic' : 'the language of the subject above (English when it is written in English), whatever the samples\' language';
}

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
    const outline = readOutline(body?.outline);
    if (!outline) return NextResponse.json({ error: 'This template has no text to write.' }, { status: 400 });
    const language = getAiLanguage(body?.language);
    const length = getAiLength(body?.length);

    const chain = textChain(readProviders(body));
    const timeoutFor = (p: TextProvider) => (p.id === 'gemini' ? GEMINI_TIMEOUT_MS : OTHER_TIMEOUT_MS);
    const answer = await askChain(chain, {
      system: buildAdaptPrompt(info, language, length, outline.multiPage),
      user: `SUBJECT:\n${prompt}\n\nANSWER LANGUAGE: write every text in ${answerLanguage(language, prompt)}.\n\nOUTLINE (${outline.multiPage ? `${outline.pages.length} page types; the template has ${outline.pageCount} pages` : 'one page, type "p1"'}):\n${JSON.stringify(outline.pages)}`,
      maxTokens: MAX_OUTPUT_TOKENS,
      timeoutFor,
      deadline: Date.now() + BUDGET_MS,
    });
    const pages = sanitizeAdapt(answer.json, outline);
    if (!pages.length) return NextResponse.json({ error: 'The AI did not write the template. Please try again.' }, { status: 422 });

    // Parts the model left out would show the template's sample text: ask once for just those.
    const types = new Map(outline.pages.map(p => [p.type, p]));
    const missing = pages.map(p => {
      const t = types.get(p.type)!;
      return {
        type: p.type,
        slots: t.slots.filter(s => !p.slots[s.id]),
        lists: t.lists.filter(l => !p.lists[l.id]),
      };
    });
    const gaps = missing.reduce((n, m) => n + m.slots.length + m.lists.length, 0);
    let filled = 0;
    if (gaps) {
      try {
        const more = await askChain(chain, {
          system: buildAdaptPrompt(info, language, length, outline.multiPage),
          user: `SUBJECT:\n${prompt}\n\nANSWER LANGUAGE: write every text in ${answerLanguage(language, prompt)}.\n\nYOUR ANSWER SO FAR:\n${JSON.stringify({ pages })}\n\nIt left out these parts. Write ONLY them, about the subject, without repeating what is already written, as {"pages":[...]} with the same page order and types (empty "slots"/"lists" for pages with nothing missing):\n${JSON.stringify(missing.map(m => ({ type: m.type, slots: m.slots, lists: m.lists })))}`,
          maxTokens: 8_000,
          timeoutFor,
          deadline: Date.now() + 60_000,
          tries: 2,
        });
        const extra = sanitizeAdapt(more.json, outline);
        pages.forEach((p, i) => {
          const e = extra[i];
          if (!e || e.type !== p.type) return;
          for (const [k, v] of Object.entries(e.slots)) if (!p.slots[k]) (p.slots[k] = v), filled++;
          for (const [k, v] of Object.entries(e.lists)) if (!p.lists[k]) (p.lists[k] = v), filled++;
        });
      } catch (error) {
        console.warn('AI template adapt: filling the missing parts failed', error);
      }
    }
    return NextResponse.json({
      pages,
      rtl: isRtl(language, prompt),
      // Debugging: the plan's shape (pages, list lengths) and who wrote it.
      plan: pages.map(p => ({ type: p.type, lists: Object.fromEntries(Object.entries(p.lists).map(([k, v]) => [k, v.length])) })),
      missing: { first: gaps, filled },
      answeredBy: { provider: answer.provider.name, model: answer.model, switched: answer.switched },
    });
  } catch (error: unknown) {
    console.error('AI template adapt error:', error);
    const code = statusOf(error);
    const message = error instanceof Error ? error.message : '';
    const friendly =
      code === 503 || code === 429
        ? `The AI services are busy right now (${message}). Please try again in a moment, or add another service in Settings → AI integration.`
        : error instanceof TruncatedError
          ? 'The AI got stuck writing this one. Please try again, or choose a shorter length.'
          : error instanceof ProviderError
            ? message
            : message || 'Something went wrong while writing the template.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
