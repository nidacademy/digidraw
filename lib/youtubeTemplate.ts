import { getCommonBounds } from '@excalidraw/excalidraw';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { Sketch } from '@/lib/nidStyle';

/**
 * "Video Course Handout": the user's Arabic course handouts for their videos
 * (my-templates/Presentation .pdf), rebuilt as a board. A clean document look,
 * not hand-drawn: right-aligned Arabic, every term written "Arabic - English",
 * with the English part kept in Latin script.
 *  - copper label boxes with white text for the main sections ("محتوى الدورة :")
 *  - navy term headings ("ذاكرة الأداة - Memory :") followed by a paragraph
 *  - dark red for brand and key names inside sentences, the "مثال" markers
 *    and the sub-level headings, and the XML tags of the prompt example
 *  - a table of contents with ❖ ➢ ■ levels, a pricing table, a screenshot
 *    with red dotted callouts, a pastel tree, and a bad/good prompt pair
 *
 * Each part of the course is its own numbered frame, so the board scrolls like
 * the handout and presents page by page. The content is a reusable outline for
 * an AI-tool course: replace "الأداة" and the placeholders with the tool.
 */

type El = ExcalidrawElement;
type Run = { text: string; color?: string };

const C = {
  ink: '#1e1e1e',
  soft: '#495057',
  copper: '#ad6a2c',
  navy: '#1f3f8a',
  red: '#9a1b10',
  callout: '#e03131',
  rule: '#ced4da',
  faint: '#e9ecef',
  gray: '#868e96',
  // Tree tones, sampled from the handout's diagram.
  root: { fill: '#f1f1fd', stroke: '#9693d1', text: '#3c3a8c' },
  simple: { fill: '#e9f6f1', stroke: '#7ca99c', text: '#245a4c' },
  advanced: { fill: '#f9f0ec', stroke: '#bf8d79', text: '#7c3f22' },
} as const;

/** Page column; frames get PAD around it, so L - PAD must stay above 0. */
const L = 200;
const R = 1700;
const W = R - L;
const PAD = 90;

const SIZE = { label: 34, term: 32, body: 27, toc: 26, small: 22 };

const bottom = (els: El[]) => getCommonBounds(els)[3];
const last = (s: Sketch, from: number) => bottom(s.els.slice(from));

/** Estimated width: Arabic glyphs average about 0.36 of the font size and Latin ones about 0.52; a margin is added. */
const textW = (text: string, size: number) =>
  [...text].reduce((w, ch) => w + (/[\u0600-\u06FF]/.test(ch) ? 0.4 : 0.58), 0) * size;

/** Word wrap by estimated width. */
function wrap(text: string, maxW: number, size: number): string {
  return text
    .split('\n')
    .map(line => {
      const out: string[] = [];
      let cur = '';
      for (const word of line.split(/\s+/).filter(Boolean)) {
        if (cur && textW(`${cur} ${word}`, size) > maxW) {
          out.push(cur);
          cur = word;
        } else cur = cur ? `${cur} ${word}` : word;
      }
      if (cur) out.push(cur);
      return out.join('\n');
    })
    .join('\n');
}

/* --------------------------------- parts --------------------------------- */

/** Copper box with white text, right-aligned ("أسعار الخطط :"). Returns the y below it. */
function label(s: Sketch, y: number, text: string): number {
  const start = s.els.length;
  s.text(text, { x: R - 16, y: y + 10, size: SIZE.label, color: '#ffffff', align: 'right' });
  s.boxBehind(start, { pad: 12, fill: C.copper, stroke: C.copper, strokeWidth: 1, square: true });
  return last(s, start) + 50;
}

/** One right-aligned line or block in a single colour. Returns the y below it. */
function line(s: Sketch, y: number, text: string, o: { size?: number; color?: string; x?: number; gap?: number } = {}): number {
  const start = s.els.length;
  s.text(text, { x: o.x ?? R, y, size: o.size ?? SIZE.body, color: o.color ?? C.ink, align: 'right' });
  return last(s, start) + (o.gap ?? 22);
}

/** A wrapped paragraph. */
function para(s: Sketch, y: number, text: string, o: { x?: number; w?: number; size?: number; gap?: number } = {}): number {
  const size = o.size ?? SIZE.body;
  return line(s, y, wrap(text, o.w ?? W, size), { x: o.x, size, gap: o.gap ?? 44 });
}

/** One line with coloured words, read right to left. */
function runs(s: Sketch, y: number, parts: Run[], o: { x?: number; size?: number; gap?: number } = {}): number {
  const size = o.size ?? SIZE.body;
  const made = s.row(parts, { x: o.x ?? R, y, size, dir: 'rtl' });
  return bottom(made) + (o.gap ?? 22);
}

/** Navy term heading and its definition. */
function term(s: Sketch, y: number, heading: string, text: string, o: { x?: number; color?: string } = {}): number {
  const x = o.x ?? R;
  y = line(s, y, heading, { x, size: SIZE.term, color: o.color ?? C.navy, gap: 18 });
  return para(s, y, text, { x, w: x - L });
}

/** A bulleted use case: "-" + navy term, its text, and a red "مثال" to show in the video. */
function caseItem(s: Sketch, y: number, heading: string, text: string): number {
  const x = R - 40;
  s.text('-', { x: R, y, size: SIZE.term, color: C.ink, align: 'right' });
  y = line(s, y, heading, { x, size: SIZE.term, color: C.navy, gap: 16 });
  y = para(s, y, text, { x, w: x - L, gap: 10 });
  return line(s, y, 'مثال', { x, size: SIZE.body, color: C.red, gap: 44 });
}

/** Wraps what `draw` adds in a numbered frame. Returns the frame's height. */
function page(s: Sketch, name: string, top: number, draw: (y: number) => number): number {
  const start = s.els.length;
  const end = draw(top);
  const h = end - top + 2 * PAD - 30;
  s.frame(name, { x: L - PAD, y: top - PAD, w: W + 2 * PAD, h }, start);
  return h;
}

/** Moves the elements in [from, to) by (dx, dy). Arrow points are relative, so they follow. */
function shift(s: Sketch, from: number, to: number, dx: number, dy: number) {
  for (let i = from; i < to; i++) {
    const e = s.els[i];
    s.els[i] = { ...e, x: e.x + dx, y: e.y + dy } as El;
  }
}

/* --------------------------------- pages --------------------------------- */

const TOC: { level: 0 | 1 | 2; ar: string; en?: string }[] = [
  { level: 0, ar: 'مقدمة' },
  { level: 0, ar: 'نظرة عامة على المنصة -', en: 'Platform Overview' },
  { level: 0, ar: 'نظرة عامة على الأسعار -', en: 'Pricing Overview' },
  { level: 0, ar: 'نظرة عامة على الواجهة -', en: 'Interface Overview' },
  { level: 1, ar: 'الواجهة الرئيسية -', en: 'Main Interface' },
  { level: 1, ar: 'التصفح الخفي -', en: 'Incognito mode' },
  { level: 1, ar: 'الشريط الجانبي -', en: 'Sidebar' },
  { level: 0, ar: 'كيفية الاستخدام:' },
  { level: 1, ar: 'الاستخدام البسيط:' },
  { level: 2, ar: 'الاستخدام الشخصي -', en: 'Personal use' },
  { level: 2, ar: 'عرض البيانات -', en: 'Data visualization' },
  { level: 2, ar: 'تحليل البيانات -', en: 'Data Analysis' },
  { level: 2, ar: 'تصميم التطبيقات -', en: 'Design Apps' },
  { level: 1, ar: 'الاستخدام المتقدم:' },
  { level: 2, ar: 'تخصيص الأداة -', en: 'Personalization' },
  { level: 2, ar: 'كتابة الأوامر -', en: 'Prompting' },
];
const MARKERS = ['❖', '➢', '■'];

function cover(s: Sketch, y: number): number {
  // Logo and name, centred, as on the handout's first page.
  const logo = 230;
  const nameSize = 150;
  const nameW = 'Tool Name'.length * nameSize * 0.52;
  const x0 = L + (W - logo - 50 - nameW) / 2;
  s.placeholder({ x: x0, y, w: logo, h: logo }, 'الشعار', 26);
  s.text('Tool Name', { x: x0 + logo + 50, y: y + (logo - nameSize * 1.25) / 2, size: nameSize, align: 'left' });
  y += logo + 220;

  // Table of contents on the right, a picture on the left.
  const top = y;
  y = label(s, y, 'محتوى الدورة :') + 20;
  for (const item of TOC) {
    if (item.level === 0 && item !== TOC[0]) y += 10;
    const x = R - 20 - item.level * 90;
    const parts: Run[] = [{ text: MARKERS[item.level] }, { text: item.ar }];
    if (item.en) parts.push({ text: item.en, color: C.navy });
    y = runs(s, y, parts, { x, size: SIZE.toc, gap: 16 });
  }
  s.placeholder({ x: L + 40, y: top + 160, w: 520, h: 560 }, 'ضع صورة أو شعار الأداة هنا', 26);
  return Math.max(y, top + 720);
}

function intro(s: Sketch, y: number): number {
  y = label(s, y, 'اسم الأداة :');
  y = para(
    s,
    y,
    'هو مساعد ذكاء اصطناعي متعدد الاستخدامات. اكتب هنا تعريفاً قصيراً بالأداة: ما هي، وما المهام التي تؤديها، ولمن صُممت. سطران أو ثلاثة أسطر تكفي ليفهم المشاهد الفكرة قبل أن ننتقل إلى التفاصيل.',
    { gap: 14 },
  );
  y = runs(s, y, [
    { text: 'تم تطويرها من طرف شركة' },
    { text: 'Company Name', color: C.red },
    { text: '، وتعمل كبرنامج دردشة تفاعلي مشابه لـ' },
    { text: 'Assistant Name', color: C.red },
  ], { gap: 70 });

  y = label(s, y, 'الشركة المطورة :');
  y = para(
    s,
    y,
    'هي شركة تعمل في مجال الذكاء الاصطناعي. اذكر هنا من أسسها ومتى، وما هدفها، وما أشهر منتجاتها، ولماذا يهم المستخدم أن يعرف من يقف وراء الأداة.',
    { gap: 70 },
  );

  y = para(
    s,
    y,
    'ماذا تستطيع الأداة أن تفعل؟ اذكر أهم قدراتها: كتابة النصوص، البرمجة، تحليل الملفات، إنشاء صفحات وتطبيقات تفاعلية... ثم اذكر ما لا تستطيع فعله حتى تكون توقعات المشاهد واضحة.',
    { gap: 14 },
  );
  return runs(s, y, [
    { text: 'لأنها تعتمد على نماذج لغوية كبيرة' },
    { text: '(LLM)', color: C.red },
    { text: 'مصممة للعمل على النصوص والكود.' },
  ], { gap: 0 });
}

function pricing(s: Sketch, y: number): number {
  y = label(s, y, 'أسعار الخطط :') + 30;
  // Columns from the right: plan, price, audience, features.
  const cols = [260, 300, 340, 600];
  const xs: number[] = [];
  cols.reduce((right, w) => (xs.push(right), right - w), R);
  const rows = [
    ['الخطة', 'السعر', 'لمن موجهة', 'أهم الميزات'],
    ['Free (مجاني)', '0 دولار', 'المبتدئين أو التجربة', 'استخدام أساسي مع حدود في عدد الرسائل'],
    ['Pro', '20$ شهريًا', 'المستخدمين اليوميين', 'استخدام أكبر، وصول أفضل للنماذج ومشاريع غير محدودة'],
    ['Max', 'يبدأ من 100$ شهريًا', 'المستخدمين المتقدمين جدًا', 'حدود استخدام كبيرة جدًا، أولوية وقت الضغط ووصول مبكر للميزات'],
    ['Team', '25$ لكل مستخدم', 'الفرق الصغيرة والمتوسطة', 'إدارة فريق، تعاون بين المستخدمين وأدوات مشاركة'],
    ['Enterprise', 'حسب الاتفاق', 'الشركات الكبيرة', 'أمان عالٍ، تحكم إداري متقدم ودعم مؤسسي كامل'],
  ];
  rows.forEach((cells, r) => {
    const start = s.els.length;
    cells.forEach((cell, c) => {
      const size = r === 0 ? SIZE.small : c === 0 ? 25 : SIZE.small;
      s.text(wrap(cell, cols[c] - 40, size), { x: xs[c] - 10, y, size, color: r === 0 ? C.soft : C.ink, align: 'right' });
    });
    y = last(s, start) + 26;
    s.line({ x: L, y }, { x: R, y }, r === 0 ? C.rule : C.faint, r === 0 ? 2 : 1);
    y += 28;
  });
  return y - 28;
}

function interfacePage(s: Sketch, y: number): number {
  y = label(s, y, 'نظرة عامة على الواجهة :') + 30;
  // Callout labels above the screenshot, each pointing at a red dotted box.
  const shot = { x: L + 100, y: y + 150, w: W - 200, h: 640 };
  const boxes = [
    { name: 'Side Bar', b: { x: shot.x + 30, y: shot.y + 30, w: 250, h: shot.h - 60 } },
    { name: 'Main Interface', b: { x: shot.x + 400, y: shot.y + 60, w: 620, h: 200 } },
    { name: 'incognito chat', b: { x: shot.x + shot.w - 110, y: shot.y + 30, w: 70, h: 70 } },
  ];
  s.placeholder(shot, 'ضع لقطة شاشة الواجهة هنا', 30);
  for (const { name, b } of boxes) {
    s.rect(b, { stroke: C.callout, dotted: true, strokeWidth: 2 });
    const cx = Math.min(b.x + b.w / 2, R - 120);
    s.text(name, { x: cx, y, size: SIZE.term, align: 'center' });
    s.arrowXY({ x: cx, y: y + 54 }, { x: b.x + b.w / 2, y: b.y - 10 }, C.callout);
  }
  y = shot.y + shot.h + 110;

  y = term(
    s,
    y,
    'نموذج لغوي كبير - LLM - Large Language Model :',
    'هو برنامج ذكاء اصطناعي متطور يعتمد على "التعلم العميق"، وتم تدريبه على كميات هائلة من النصوص والبيانات. يهدف إلى فهم اللغة البشرية، توليد النصوص، الترجمة، والإجابة على الأسئلة بأسلوب يحاكي طريقة تواصل البشر.',
  );
  y = term(
    s,
    y,
    'ذاكرة الأداة - Memory :',
    'ميزة تسمح للأداة بالاحتفاظ بالمعلومات والتفاصيل من المحادثات السابقة وتذكرها، فتقدم إجابات أكثر تخصيصاً دون الحاجة إلى تكرار التعليمات في كل مرة.',
  );
  return term(
    s,
    y,
    'روابط الأداة - Connectors :',
    'أدوات ربط تسمح للأداة بالاتصال بمصادر بيانات أو تطبيقات خارجية بشكل آمن (مثل خدمات التخزين السحابي)، فتجيب اعتماداً على بياناتك الفعلية بدلاً من المعلومات التي تدربت عليها مسبقاً فقط.',
  ) - 44;
}

function features(s: Sketch, y: number): number {
  y = label(s, y, 'أهم المميزات :');
  const items: [string, string][] = [
    [
      'مشاريع الأداة - Projects :',
      'مساحات عمل مخصصة (Workspaces) لتنظيم المحادثات حول موضوع أو هدف محدد. يمكنك رفع ملفات ومستندات خاصة بالمشروع، ووضع تعليمات مخصصة (Custom Instructions) تلتزم بها الأداة داخل هذا المشروع فقط.',
    ],
    [
      'مخرجات الأداة - Artifacts :',
      'ميزة تتيح إنشاء وعرض محتوى تفاعلي ومنفصل مثل صفحات الويب والتطبيقات البسيطة والمستندات، بحيث يمكن معاينته والتفاعل معه مباشرة داخل الواجهة.',
    ],
    [
      'مهارات الأداة - Skills :',
      'قدرات إضافية تمكّن الأداة من أداء مهام متخصصة تتجاوز توليد النصوص، مثل تحليل البيانات المعقدة وكتابة الأكواد وتشغيلها واستخراج المعلومات من الملفات الضخمة.',
    ],
    [
      'أنماط الأداة - Styles :',
      'ميزة تتيح تخصيص أسلوب الاستجابة من حيث النبرة والصياغة، مثل اختيار أسلوب رسمي أو بسيط أو إبداعي، لتناسب طبيعة المحتوى واحتياجات المستخدم.',
    ],
  ];
  for (const [h, t] of items) y = term(s, y, h, t);
  return y - 44;
}

function howTo(s: Sketch, y: number): number {
  y = label(s, y, 'كيفية الاستخدام :') + 60;
  type Tone = { fill: string; stroke: string; text: string };
  const node = (cx: number, top: number, w: number, text: string, tone: Tone) => {
    s.rect({ x: cx - w / 2, y: top, w, h: 96 }, { label: text, fill: tone.fill, stroke: tone.stroke, textColor: tone.text, rounded: true, size: 23, strokeWidth: 1 });
    return { cx, top, bottom: top + 96, w };
  };
  const link = (from: { cx: number; bottom: number; w: number }, to: { cx: number; top: number }, i: number, n: number) => {
    const spread = n > 1 ? (i / (n - 1) - 0.5) * from.w * 0.6 : 0;
    s.line({ x: from.cx + spread, y: from.bottom }, { x: to.cx, y: to.top }, '#adb5bd', 1);
  };

  const leafW = 200;
  const leafGap = 26;
  const simpleLeaves = ['Personal\nuse', 'Data\nvisualization', 'Data\nanalysis', 'Design\nsimple apps'];
  const advLeaves = ['Personalization', 'Prompting'];
  const simpleSpan = simpleLeaves.length * leafW + (simpleLeaves.length - 1) * leafGap;
  const advW = 250;
  const advSpan = advLeaves.length * advW + leafGap;

  const root = node(L + W / 2, y, 440, 'How to use the tool\nYour AI assistant', C.root);
  const simple = node(L + simpleSpan / 2, y + 220, 340, 'Simple use\nEveryday tasks', C.simple);
  const adv = node(R - advSpan / 2, y + 220, 340, 'Advanced use\nPower features', C.advanced);
  link(root, simple, 0, 2);
  link(root, adv, 1, 2);
  simpleLeaves.forEach((t, i) => link(simple, node(L + leafW / 2 + i * (leafW + leafGap), y + 440, leafW, t, C.simple), i, simpleLeaves.length));
  advLeaves.forEach((t, i) => link(adv, node(R - advSpan + advW / 2 + i * (advW + leafGap), y + 440, advW, t, C.advanced), i, advLeaves.length));

  // Legend.
  const ly = y + 640;
  const legend: [string, Tone][] = [['Simple use', C.simple], ['Advanced use', C.advanced]];
  legend.forEach(([t, tone], i) => {
    const lx = L + W / 2 - 240 + i * 280;
    s.rect({ x: lx, y: ly + 4, w: 24, h: 24 }, { fill: tone.fill, stroke: tone.stroke, strokeWidth: 1, rounded: true });
    s.text(t, { x: lx + 36, y: ly, size: SIZE.small, color: C.soft, align: 'left' });
  });
  return ly + 40;
}

function simpleUse(s: Sketch, y: number): number {
  y = line(s, y, '- استخدام بسيط - Simple use :', { size: SIZE.term, color: C.red, gap: 18 });
  y = para(s, y, 'يقصد به الاستخدام اليومي المباشر دون الحاجة إلى إعدادات معقدة أو تخصيصات مسبقة، حيث يعتمد المستخدم على إدخال أوامر أو أسئلة بسيطة للحصول على نتائج فورية.', { gap: 50 });
  const items: [string, string][] = [
    ['الاستخدام الشخصي - Personal use :', 'تُستخدم الأداة هنا لتسهيل المهام اليومية وتحسين الإنتاجية: البحث عن المعلومات، تنظيم الأفكار، كتابة النصوص أو تلخيص المحتوى، بطريقة سريعة ودون تعقيد تقني.'],
    ['عرض البيانات - Data visualization :', 'قدرة الأداة على تقديم المعلومات بشكل منظم وواضح، سواء كانت نصوصاً أو جداول أو ملخصات، مما يساعد على استيعاب المعلومات بسرعة واتخاذ قرارات مبنية عليها.'],
    ['تحليل البيانات - Data Analysis :', 'استخدام الأداة لفهم البيانات واستخلاص الأنماط والاستنتاجات منها: تفسير الأرقام، مقارنة النتائج، وتحديد العلاقات بين العناصر داخل مجموعة بيانات.'],
    ['تصميم تطبيقات - Web Apps :', 'إنشاء نماذج أولية أو تطبيقات خفيفة من التعليمات النصية، مثل صفحات ويب بسيطة أو أدوات تفاعلية، دون الحاجة إلى خبرة برمجية متقدمة.'],
  ];
  for (const [h, t] of items) y = caseItem(s, y, h, t);
  return y - 44;
}

function advancedUse(s: Sketch, y: number): number {
  y = line(s, y, 'الاستخدام المتقدم - Advanced use', { size: SIZE.term, color: C.red, gap: 18 });
  y = para(s, y, 'يتطلب هذا المستوى فهماً أعمق لقدرات الأداة، حيث يتم استخدامها بشكل احترافي لتخصيص المخرجات وتحقيق نتائج دقيقة تتناسب مع احتياجات محددة.', { gap: 50 });
  s.text('-', { x: R, y, size: SIZE.term, color: C.navy, align: 'right' });
  y = term(s, y, 'تخصيص الأداة - Personalization :', 'ضبط سلوك الأداة ليتوافق مع متطلبات المستخدم أو طبيعة المشروع، بهدف تحسين جودة النتائج وجعلها أكثر دقة وملاءمة للسياق المطلوب.', { x: R - 40 });
  const items: [string, string][] = [
    ['تفضيلات الملف الشخصي - Profile preferences :', 'الإعدادات العامة التي تحدد أسلوب الاستجابة، مثل اللغة المستخدمة ونبرة الكتابة ومستوى التفصيل.'],
    ['تعليمات المشروع - Project instructions :', 'قواعد وإرشادات تُحدَّد مسبقاً لتأخذها الأداة بعين الاعتبار أثناء تنفيذ المهام، وتضمن الاتساق في المخرجات خاصة في المشاريع الطويلة.'],
    ['الأنماط - Styles :', 'الأسلوب أو الصيغة التي يُقدَّم بها المحتوى، مثل الكتابة الرسمية أو التسويقية أو التعليمية.'],
  ];
  for (const [h, t] of items) {
    s.text('-', { x: R - 80, y, size: SIZE.term, align: 'right' });
    y = term(s, y, h, t, { x: R - 120, color: C.ink });
  }
  return y - 44;
}

const PROMPT_TAGS: [string, string][] = [
  ['Goal', 'إنشاء خطة تسويق رقمي كاملة لمقهى محلي في المغرب لزيادة عدد الزبائن والمتابعين على وسائل التواصل الاجتماعي.'],
  ['context', '- نوع المشروع: مقهى في الدار البيضاء\n- الجمهور المستهدف: الطلبة، الشباب العاملين، والسياح\n- الميزانية: منخفضة (تسويق مجاني + إعلانات بسيطة)\n- المنصات: شبكات التواصل الاجتماعي وخرائط الإنترنت'],
  ['instructions', '- ابدأ بتحليل بسيط للمقهى والسوق المحلي\n- قدم خطة تسويق خطوة بخطوة وسهلة التطبيق\n- اقترح أفكار محتوى لإنستغرام (صور + ريلز)\n- اجعل النص مناسباً للمبتدئين وسهل الفهم'],
  ['output_format', '- استخدم عناوين واضحة ومنظمة\n- اكتب على شكل فقرات وليس نقاط\n- قدم محتوى عملياً وقابلاً للتطبيق مباشرة'],
];

function prompting(s: Sketch, y: number): number {
  s.text('-', { x: R, y, size: SIZE.term, color: C.navy, align: 'right' });
  y = line(s, y, 'كتابة الأوامر - Prompting', { x: R - 40, size: SIZE.term, color: C.navy, gap: 36 });

  const x = R - 80;
  s.text('-', { x, y, size: SIZE.term, align: 'right' });
  y = term(s, y, 'الطريقة غير الصحيحة - Bad Prompt :', 'إدخال أوامر غامضة أو غير محددة، أو تفتقر إلى السياق الكافي. يؤدي ذلك إلى نتائج غير دقيقة أو عامة لا تلبي احتياجات المستخدم.', { x: x - 40, color: C.ink });
  y = runs(s, y, [{ text: 'مثال :', color: C.red }, { text: 'عندي مقهى في الدار البيضاء وبغيت طرق عملية باش نجيب زبائن أكثر للمقهى ديالي' }], { size: 28, gap: 60 });

  s.text('-', { x, y, size: SIZE.term, align: 'right' });
  y = term(s, y, 'الطريقة الصحيحة - Good Prompt :', 'تقديم تعليمات واضحة ودقيقة ومحددة الهدف، مع تضمين السياق الكامل والمتطلبات المطلوبة، لتحصل على مخرجات ذات جودة عالية.', { x: x - 40, color: C.ink });
  y = line(s, y, 'مثال :', { size: 28, color: C.red, gap: 30 });

  // The empty skeleton, left to right.
  const skeleton = s.text(PROMPT_TAGS.map(([t]) => `<${t}>.............</${t}>`).join('\n\n'), { x: L + 260, y, size: 28, align: 'left' });
  y = bottom([skeleton]) + 90;

  // A filled example in a light box.
  const start = s.els.length;
  const bx = R - 200;
  for (const [tag, body] of PROMPT_TAGS) {
    y = line(s, y, `<${tag}>`, { x: bx, size: SIZE.small + 2, color: C.red, gap: 8 });
    y = line(s, y, body, { x: bx, size: SIZE.small, gap: 8 });
    y = line(s, y, `</${tag}>`, { x: bx, size: SIZE.small + 2, color: C.red, gap: 36 });
  }
  s.boxBehind(start, { pad: 40, fill: '#f8f9fa', stroke: C.rule, strokeWidth: 1 });
  return last(s, start);
}

/* -------------------------------- template ------------------------------- */

export function buildYoutubeTemplate(): El[] {
  const s = new Sketch(0);
  const top = 200;
  const pages: [string, (s: Sketch, y: number) => number][] = [
    ['1 - الغلاف ومحتوى الدورة', cover],
    ['2 - مقدمة', intro],
    ['3 - الأسعار', pricing],
    ['4 - الواجهة', interfacePage],
    ['5 - المميزات', features],
    ['6 - كيفية الاستخدام', howTo],
    ['7 - الاستخدام البسيط', simpleUse],
    ['8 - الاستخدام المتقدم', advancedUse],
    ['9 - كتابة الأوامر', prompting],
  ];
  // Draw every page at the same spot, then spread them in rows of three,
  // right to left like the handout's pages (page 1 at the top right).
  const COLS = 3;
  const GAP = 260;
  const step = W + 2 * PAD + GAP;
  const drawn = pages.map(([name, draw]) => {
    const start = s.els.length;
    const h = page(s, name, top, y => draw(s, y));
    return { start, end: s.els.length, h };
  });
  let rowY = 0;
  for (let r = 0; r < drawn.length; r += COLS) {
    const row = drawn.slice(r, r + COLS);
    row.forEach((p, i) => shift(s, p.start, p.end, (COLS - 1 - i) * step, rowY));
    rowY += Math.max(...row.map(p => p.h)) + GAP;
  }
  return s.els;
}
