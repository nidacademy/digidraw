import { NextRequest, NextResponse } from 'next/server';
import { getAiLanguage, getAiLength, isRtl } from '@/lib/aiOptions';
import { askChain, ProviderError, readProviders, textChain, TruncatedError, type TextProvider } from '@/lib/aiServer';
import { buildCoursePrompt, courseLanguage, COURSE_KINDS, COURSE_MIN, courseSize, sanitizeCourse, type CourseContent, type CourseKind } from '@/lib/courseContent';

/**
 * Writes a course for one of the Course templates (see lib/courseContent.ts):
 * the model plans the pages, sections or slides around the subject and writes
 * their content; the dialog draws it with the template's own code. When the
 * answer is shorter than the chosen length, one more request asks for
 * additions only (asking for the whole course again gives about the same size).
 */
const GEMINI_TIMEOUT_MS = 75_000;
const OTHER_TIMEOUT_MS = 150_000;
const MAX_OUTPUT_TOKENS = 20_000;
const BUDGET_MS = 230_000;

const statusOf = (error: unknown) => {
  const s = (error as { status?: unknown })?.status;
  return typeof s === 'number' ? s : undefined;
};

/** The list the additions go into, per kind. */
const LIST: Record<CourseKind, 'pages' | 'sections' | 'slides'> = { handout: 'pages', lesson: 'sections', strip: 'slides' };

function merge(base: CourseContent, more: CourseContent | null): CourseContent {
  if (!more || more.kind !== base.kind) return base;
  if (base.kind === 'handout' && more.kind === 'handout') return { kind: 'handout', content: { ...base.content, pages: [...base.content.pages, ...more.content.pages].slice(0, 16) } };
  if (base.kind === 'lesson' && more.kind === 'lesson') {
    // Renumber the added sections after the first ones.
    const n = base.content.sections.length;
    const added = more.content.sections.map((s, i) => ({ ...s, heading: s.heading.replace(/^\s*\d+/, String(n + i + 1)) }));
    return { kind: 'lesson', content: { ...base.content, sections: [...base.content.sections, ...added].slice(0, 10) } };
  }
  if (base.kind === 'strip' && more.kind === 'strip') return { kind: 'strip', content: { ...base.content, slides: [...base.content.slides, ...more.content.slides].slice(0, 12) } };
  return base;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const prompt = typeof body?.prompt === 'string' ? body.prompt.trim().slice(0, 6000) : '';
    if (!prompt) return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    const kind = COURSE_KINDS.includes(body?.kind) ? (body.kind as CourseKind) : null;
    if (!kind) return NextResponse.json({ error: 'Unknown course template.' }, { status: 400 });
    const language = getAiLanguage(body?.language);
    const length = getAiLength(body?.length);
    const rtl = isRtl(language, prompt);

    const chain = textChain(readProviders(body));
    const timeoutFor = (p: TextProvider) => (p.id === 'gemini' ? GEMINI_TIMEOUT_MS : OTHER_TIMEOUT_MS);
    const deadline = Date.now() + BUDGET_MS;
    const system = buildCoursePrompt(kind, language, length, rtl);
    const answerIn = `\n\nANSWER LANGUAGE: write every text of the course in ${courseLanguage(language, prompt)}.`;
    const answer = await askChain(chain, {
      system,
      user: `SUBJECT AND NOTES FROM THE USER:\n${prompt}${answerIn}`,
      maxTokens: MAX_OUTPUT_TOKENS,
      timeoutFor,
      deadline,
    });
    let course = sanitizeCourse(kind, answer.json, rtl);
    if (!course) return NextResponse.json({ error: 'The AI did not write a course. Please try again or add more detail.' }, { status: 422 });

    const first = courseSize(course);
    const min = COURSE_MIN[length][kind];
    if (first < min && Date.now() < deadline - 40_000) {
      const list = LIST[kind];
      try {
        const more = await askChain(chain, {
          system,
          user: `SUBJECT AND NOTES FROM THE USER:\n${prompt}\n\nYOU ALREADY WROTE THIS COURSE:\n${JSON.stringify(course.content)}\n\nIt is too short. Write ${min - first + 1} MORE ${list} that cover what is still missing (do not repeat any). Answer with JSON only: {"${list}":[…]} in the same shape.${answerIn}`,
          maxTokens: MAX_OUTPUT_TOKENS,
          timeoutFor,
          deadline,
          tries: 3,
        });
        course = merge(course, sanitizeCourse(kind, { [list]: (more.json as Record<string, unknown>)?.[list] }, rtl));
      } catch {
        // The first answer is still a course: keep it.
      }
    }

    return NextResponse.json({
      course,
      rtl,
      // Debugging: pages/sections/slides before and after the additions, and who wrote them.
      sizes: { first, final: courseSize(course) },
      answeredBy: { provider: answer.provider.name, model: answer.model, switched: answer.switched },
    });
  } catch (error: unknown) {
    console.error('AI course error:', error);
    const code = statusOf(error);
    const message = error instanceof Error ? error.message : '';
    const friendly =
      code === 503 || code === 429
        ? `The AI services are busy right now (${message}). Please try again in a moment, or add another service in Settings → AI integration.`
        : error instanceof TruncatedError
          ? 'The AI got stuck writing this one. Please try again, or choose a shorter length.'
          : error instanceof ProviderError
            ? message
            : message || 'Something went wrong while writing the course.';
    return NextResponse.json({ error: friendly }, { status: code && code >= 400 && code < 600 ? code : 500 });
  }
}
