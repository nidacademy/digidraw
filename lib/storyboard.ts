/**
 * Video storyboards: one frame per scene, read left to right in rows of three.
 * Each scene has a number and title, its length, a dashed picture area (what to
 * draw) and the narration (what to say). The narration is also stored as the
 * frame's speaker notes (`customData.notes`), so Present shows it.
 * Frames are named "1 - Hook", "2 - …", so slides follow the scene order.
 */
import { convertToExcalidrawElements, FONT_FAMILY } from '@excalidraw/excalidraw';
import type { ExcalidrawElementSkeleton } from '@excalidraw/excalidraw/data/transform';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { Storyboard } from '@/lib/aiScript';
import { nid } from '@/lib/frameworkTemplates';

type Sk = ExcalidrawElementSkeleton;

const INK = '#1e1e1e';
const SOFT = '#868e96';
const ACCENT = '#e64980';
const BLUE = '#1971c2';
const PICTURE_FILL = '#f8f9fa';
const NARRATION_FILL = '#fff9db';
const PILL_FILL = '#e7f5ff';

const FRAME_W = 900;
const PAD = 36;
const INNER = FRAME_W - PAD * 2;
const PICTURE_H = 280;
const GAP_X = 120;
const GAP_Y = 140;
const PER_ROW = 3;
const ORIGIN = { x: 100, y: 260 };

// Excalifont and Nunito average a little under half the font size per character.
const CHAR = 0.5;

/** Wrap to a width (estimated with the average glyph width). */
function wrap(text: string, maxW: number, size: number): string[] {
  const max = Math.max(8, Math.floor(maxW / (size * CHAR)));
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (line && (line + ' ' + word).length > max) {
        out.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}

const isArabic = (t: string) => /[؀-ۿ]/.test(t);

/**
 * `firstNumber` numbers the frames from there, so a storyboard added to a board
 * whose frames are already numbered presents after them (the badges still count from 1).
 */
export function buildStoryboard(board: Storyboard, o: { rtl?: boolean; firstNumber?: number } = {}): ExcalidrawElement[] {
  const all = `${board.title} ${board.scenes.map(s => s.narration).join(' ')}`;
  const rtl = o.rtl ?? isArabic(all);
  // Excalifont has no Arabic letters: Arabic boards are written in Nunito.
  const font = rtl ? FONT_FAMILY.Nunito : FONT_FAMILY.Excalifont;
  const align = rtl ? 'right' : 'left';
  const items: Sk[] = [];
  const text = (x: number, y: number, t: string, size: number, color = INK, w = INNER, a: 'left' | 'right' | 'center' = align) => {
    const id = nid();
    // Right- and centre-aligned text is anchored at its right edge / centre.
    const ax = a === 'right' ? x + w : a === 'center' ? x + w / 2 : x;
    items.push({ type: 'text', id, x: ax, y, text: t, fontSize: size, fontFamily: font, strokeColor: color, textAlign: a } as unknown as Sk);
    return id;
  };
  const rect = (x: number, y: number, w: number, h: number, s: { fill?: string; stroke?: string; dashed?: boolean }) => {
    const id = nid();
    items.push({
      type: 'rectangle',
      id,
      x,
      y,
      width: w,
      height: h,
      strokeColor: s.stroke ?? 'transparent',
      backgroundColor: s.fill ?? 'transparent',
      fillStyle: 'solid',
      strokeWidth: 2,
      strokeStyle: s.dashed ? 'dashed' : 'solid',
      roughness: 1,
      roundness: { type: 3 },
    } as unknown as Sk);
    return id;
  };

  const total = board.scenes.reduce((n, s) => n + s.seconds, 0);
  // Board title above the scenes (not in a frame).
  text(ORIGIN.x, ORIGIN.y - 210, `🎬 ${board.title}`, 56, INK, FRAME_W * PER_ROW + GAP_X * (PER_ROW - 1));
  text(
    ORIGIN.x,
    ORIGIN.y - 125,
    rtl ? `${board.scenes.length} مشاهد · ${total} ثانية تقريباً` : `${board.scenes.length} scenes · about ${total} seconds`,
    26,
    SOFT,
    FRAME_W * PER_ROW + GAP_X * (PER_ROW - 1),
  );

  // Lay out every scene first, so each row of frames shares one height.
  const scenes = board.scenes.map((s, i) => {
    const narration = wrap(s.narration, INNER - 40, 22);
    const visual = wrap(s.visual || (rtl ? 'ارسم المشهد هنا' : 'Sketch the scene here'), INNER - 80, 20).slice(0, 7);
    const h = PAD + 56 + 20 + PICTURE_H + 24 + 44 + narration.length * 22 * 1.3 + 28 + PAD;
    return { s, i, narration, visual, h };
  });
  const rowH: number[] = [];
  scenes.forEach(sc => {
    const r = Math.floor(sc.i / PER_ROW);
    rowH[r] = Math.max(rowH[r] ?? 0, sc.h);
  });
  const rowY = rowH.map((_, r) => ORIGIN.y + rowH.slice(0, r).reduce((a, b) => a + b + GAP_Y, 0));

  for (const { s, i, narration, visual } of scenes) {
    const r = Math.floor(i / PER_ROW);
    const c = i % PER_ROW;
    // Right-to-left boards read from the right.
    const col = rtl ? PER_ROW - 1 - c : c;
    const fx = ORIGIN.x + col * (FRAME_W + GAP_X);
    const fy = rowY[r];
    const fh = rowH[r];
    const start = items.length;
    const x = fx + PAD;
    let y = fy + PAD;

    // Header: number badge, title, length pill.
    const badgeX = rtl ? x + INNER - 52 : x;
    items.push({
      type: 'ellipse',
      id: nid(),
      x: badgeX,
      y: y + 2,
      width: 52,
      height: 52,
      strokeColor: ACCENT,
      backgroundColor: ACCENT,
      fillStyle: 'solid',
      roughness: 1,
      label: { text: String(i + 1), fontSize: 24, fontFamily: font, strokeColor: '#ffffff' },
    } as unknown as Sk);
    text(rtl ? x + 140 : x + 70, y + 8, s.title, 34, INK, INNER - 210);
    const pillX = rtl ? x : x + INNER - 120;
    items.push({
      type: 'rectangle',
      id: nid(),
      x: pillX,
      y: y + 8,
      width: 120,
      height: 40,
      strokeColor: BLUE,
      backgroundColor: PILL_FILL,
      fillStyle: 'solid',
      roughness: 1,
      roundness: { type: 3 },
      label: { text: `⏱ ${s.seconds} s`, fontSize: 20, fontFamily: font, strokeColor: BLUE },
    } as unknown as Sk);
    y += 56 + 20;

    // Picture area: what to draw.
    rect(x, y, INNER, PICTURE_H, { fill: PICTURE_FILL, stroke: SOFT, dashed: true });
    text(x + 24, y + 18, rtl ? 'الصورة 🖼' : '🖼 Picture', 18, SOFT, INNER - 48);
    const vh = visual.length * 20 * 1.3;
    text(x + 40, y + (PICTURE_H - vh) / 2 + 10, visual.join('\n'), 20, SOFT, INNER - 80, 'center');
    y += PICTURE_H + 24;

    // Narration: what to say.
    text(x, y, rtl ? 'التعليق الصوتي 🎙' : '🎙 Narration', 20, ACCENT);
    y += 34;
    const nh = narration.length * 22 * 1.3 + 28;
    rect(x, y, INNER, nh, { fill: NARRATION_FILL });
    text(x + 20, y + 14, narration.join('\n'), 22, INK, INNER - 40);

    const kids = items.slice(start).map(k => (k as { id: string }).id);
    items.push({
      type: 'frame',
      id: nid(),
      name: `${(o.firstNumber ?? 1) + i} - ${s.title}`,
      x: fx,
      y: fy,
      width: FRAME_W,
      height: fh,
      children: kids,
      customData: { notes: s.narration, seconds: s.seconds },
    } as unknown as Sk);
  }

  return convertToExcalidrawElements(items) as ExcalidrawElement[];
}

/* ------------------------------ the template ------------------------------ */

/** Example content for the Templates Library (written for Skairo). */
export const EXAMPLE_STORYBOARD: Storyboard = {
  title: 'How a Seed Becomes a Tree',
  scenes: [
    {
      title: 'The hook',
      seconds: 8,
      visual: 'A tiny seed in an open hand, next to a huge oak tree. A question mark between them.',
      narration: 'This oak tree weighs more than a car. Fifty years ago, it fit in the palm of your hand. So where did all of it come from?',
    },
    {
      title: 'Waking up',
      seconds: 10,
      visual: 'A seed under the soil, water drops around it, a small crack opening in its shell.',
      narration: 'A seed is a sleeping plant with a packed lunch. When the soil gets warm and wet, water seeps in, the shell cracks, and the plant inside wakes up.',
    },
    {
      title: 'Roots first',
      seconds: 10,
      visual: 'A root growing down and a pale shoot pushing up toward a sun drawn at the top.',
      narration: 'The first thing it grows is a root, reaching down for water. Only then does a little shoot push up, living on the food packed inside the seed.',
    },
    {
      title: 'Making food',
      seconds: 12,
      visual: 'A leaf with arrows: sunlight in from above, air in from the side, water up from the stem, sugar out.',
      narration: 'Once the first leaves open, the lunch box is no longer needed. Leaves catch sunlight and use it to turn air and water into sugar. That sugar is the building block for everything that follows.',
    },
    {
      title: 'Built from air',
      seconds: 12,
      visual: 'A tree trunk with a cloud of tiny carbon dots flowing into the leaves. A label: mostly from the air.',
      narration: 'Here is the surprise. Most of a tree\'s weight does not come from the soil. It comes from the air, from carbon pulled out of it, leaf by leaf, year after year.',
    },
    {
      title: 'The takeaway',
      seconds: 8,
      visual: 'The oak tree again, now with a small seed falling from it. A circle arrow around both.',
      narration: 'So a tree is sunlight, water and air, slowly stacked together. And one day, it drops a seed of its own.',
    },
  ],
};

export const buildExampleStoryboard = () => buildStoryboard(EXAMPLE_STORYBOARD, { rtl: false });
