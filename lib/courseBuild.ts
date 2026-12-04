/**
 * Draws AI-written course content with its template's own code (browser only).
 * See lib/courseContent.ts.
 */
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { CourseContent } from '@/lib/courseContent';
import { buildNidLessonFrom, buildNidStripFrom } from '@/lib/nidStyle';
import { buildHandoutFrom } from '@/lib/youtubeTemplate';

export function buildCourse(c: CourseContent, rtl: boolean): ExcalidrawElement[] {
  if (c.kind === 'handout') return buildHandoutFrom(c.content, rtl);
  if (c.kind === 'lesson') return buildNidLessonFrom(c.content, rtl);
  return buildNidStripFrom(c.content, rtl);
}
