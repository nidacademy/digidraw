/**
 * Content of the two Nid Academy board templates, separate from their layout
 * (`lib/nidStyle.ts` draws them). The Templates screen uses the defaults below.
 */

/** Style A: one tall lesson page. */
export interface NidLessonContent {
  /** Orange label before the title, e.g. "الوحدة الأولى :". */
  unitLabel: string;
  /** Lesson topic, e.g. "AI Agents". */
  title: string;
  /** Label of the one-sentence summary line, e.g. "ببساطة :". */
  simplyLabel: string;
  /** Text inside screenshot placeholders, e.g. "ضع لقطة الشاشة هنا". */
  screenshotLabel: string;
  /** Label of example boxes, e.g. "مثال :". */
  exampleLabel: string;
  /** Label of tip boxes, e.g. "ملاحظة :". */
  tipLabel: string;
  /** Numbered sections; their headings also make the agenda under the title. */
  sections: NidLessonSection[];
  /** Closing recap line, e.g. "Workflow : Trigger + Nodes = Output". */
  formula: string;
}

export interface NidLessonSection {
  /** Numbered question or title, e.g. "1 - ما هو الـ Workflow ؟". */
  heading: string;
  /** Word or phrase of the heading shown in blue (usually the English term). */
  term?: string;
  /** Explanation paragraph. */
  text?: string;
  /** One-sentence summary shown after `simplyLabel`. */
  simply?: string;
  /** Up to 3 labels pointing at a screenshot placeholder. */
  callouts?: string[];
  /** Defined terms (orange) with their explanation. */
  points?: { term: string; text: string }[];
  /** A concrete example, drawn in a yellow box. */
  example?: string;
  /** A practical tip or warning, drawn in a dashed blue box. */
  tip?: string;
  /** Two columns compared side by side (e.g. Workflow vs AI Agent). */
  compare?: { left: NidColumn; right: NidColumn };
  /** 2 to 6 steps drawn as connected boxes, each with an optional line of explanation. */
  steps?: { label: string; text?: string }[];
}

export interface NidColumn {
  title: string;
  items: string[];
}

/** Style B: slide-like frames side by side. */
export interface NidStripContent {
  title: string;
  subtitle: string;
  /** Line above the agenda on the first slide, e.g. "تشاهدون في هذا الفيديو :". */
  intro: string;
  slides: NidSlide[];
}

export const NID_SLIDE_LAYOUTS = ['tree', 'cards', 'tools', 'chips', 'steps', 'compare', 'funnel', 'definition'] as const;
export type NidSlideLayout = (typeof NID_SLIDE_LAYOUTS)[number];

export interface NidSlide {
  /** Short frame name, e.g. "الفكرة". Frames are numbered automatically. */
  name: string;
  /** Orange heading at the top of the slide. */
  heading: string;
  /** Optional English subtitle shown after the heading. */
  subheading?: string;
  /** Short intro paragraph under the heading. */
  text?: string;
  /**
   * tree: `root` with items as branches. cards: items as criteria with text.
   * tools: items as tool name + what it does. chips: items as categories with chips.
   * steps: items as ordered steps with an optional line of text each.
   * compare: exactly 2 items (the two sides), each with `chips` as its bullet points.
   * funnel: 3–5 items from widest to narrowest stage, with text beside each.
   * definition: `root` is the term, `text` its definition (in a big card), items are examples.
   */
  layout: NidSlideLayout;
  root?: string;
  items: { label: string; text?: string; chips?: string[] }[];
}

/* ------------------------------------------------------------------ */
/* Defaults (the Templates screen)                                     */
/* ------------------------------------------------------------------ */

export const DEFAULT_NID_LESSON: NidLessonContent = {
  unitLabel: 'الوحدة الأولى :',
  title: 'Topic Name',
  simplyLabel: 'ببساطة :',
  screenshotLabel: 'ضع لقطة الشاشة هنا',
  exampleLabel: 'مثال :',
  tipLabel: 'ملاحظة :',
  sections: [
    {
      heading: '1 - ما هو الـ Topic ؟',
      term: 'Topic',
      text: 'الـ Topic هو … اكتب هنا تعريفاً مختصراً وواضحاً للمفهوم،\nثم اشرح الفكرة الأساسية في سطر أو سطرين.',
      simply: 'شرح الفكرة في جملة واحدة واضحة.',
      callouts: ['node ( Trigger )', 'nodes ( Action )', 'output : Results'],
    },
    {
      heading: '2 - مكونات Topic بالتفصيل ؟',
      term: 'Topic',
      points: [
        { term: 'المسبب - Trigger', text: 'المسبب هو الحدث الذي يبدأ العملية تلقائياً، أي الشرط الذي عند حدوثه يبدأ كل شيء.' },
        { term: 'العقد - Nodes', text: 'العقد هي الخطوات الفردية، حيث تقوم كل عقدة بمهمة محددة مثل قراءة البيانات أو إرسالها.' },
        { term: 'النتيجة - Output', text: 'هي النتيجة النهائية بعد مرور البيانات عبر جميع الخطوات.' },
      ],
    },
    {
      heading: '3 - مثال تطبيقي خطوة بخطوة',
      steps: [{ label: '1 - Trigger' }, { label: '2 - Action' }, { label: '3 - Output' }],
    },
  ],
  formula: 'Topic : Trigger  +  Nodes  =  Output',
};

export const DEFAULT_NID_STRIP: NidStripContent = {
  title: 'عنوان الدرس هنا',
  subtitle: 'Lesson Title in English',
  intro: 'تشاهدون في هذا الفيديو :',
  slides: [
    {
      name: 'الفكرة',
      heading: 'الفكرة الأساسية',
      subheading: 'Main Idea',
      text: 'قبل أن نبدأ، يجب أولًا فهم الفكرة الأساسية لهذا الدرس.\nاكتبوا هنا مقدمة قصيرة تشرح لماذا هذه الخطوة مهمة.',
      layout: 'tree',
      root: 'الفكرة الرئيسية',
      items: [{ label: 'الفرع الأول' }, { label: 'الفرع الثاني' }, { label: 'الفرع الثالث' }],
    },
    {
      name: 'المعايير',
      heading: 'معايير الاختيار',
      text: 'قبل الاختيار، قيّموه وفقًا لهذه المعايير الأربعة الأساسية:',
      layout: 'cards',
      items: [
        { label: 'اهتمام الجمهور', text: 'سطر يشرح هذا المعيار ولماذا هو مهم.' },
        { label: 'القيمة التجارية', text: 'سطر يشرح هذا المعيار ولماذا هو مهم.' },
        { label: 'المنافسة', text: 'سطر يشرح هذا المعيار ولماذا هو مهم.' },
        { label: 'إمكانية إنتاج المحتوى', text: 'سطر يشرح هذا المعيار ولماذا هو مهم.' },
      ],
    },
    {
      name: 'الأدوات',
      heading: 'الأدوات التي سنستخدمها',
      layout: 'tools',
      items: [
        { label: 'Search trends tool', text: 'يساعدكم على معرفة ما إذا كان الجمهور مهتمًا بالمجال.' },
        { label: 'SEO analysis tool', text: 'يساعدكم على اكتشاف المواقع الناجحة وفهم كيف تربح.' },
        { label: 'Discussion forums', text: 'يساعدكم على فهم أسئلة الجمهور ومشكلاته.' },
        { label: 'Visual discovery sites', text: 'يساعدكم على اكتشاف المواضيع الأكثر انتشارًا.' },
      ],
    },
    {
      name: 'الخريطة',
      heading: 'خريطة المجالات',
      layout: 'chips',
      items: [
        { label: 'المال والأعمال', chips: ['المال الشخصي والاستثمار', 'ريادة الأعمال (Business)', 'التسويق الرقمي', 'التجارة الإلكترونية'] },
        { label: 'التقنية', chips: ['الذكاء الاصطناعي (AI)', 'التقنية والأجهزة', 'البرمجة وتطوير الويب', 'الألعاب الإلكترونية'] },
        { label: 'السفر ونمط الحياة', chips: ['السفر والسياحة (Travel)', 'الرحالة الرقميون (Nomad)', 'العمل عن بُعد (Remote)', 'الرياضة (Sports)'] },
        { label: 'الصحة والجمال', chips: ['الصحة واللياقة البدنية', 'التغذية والوصفات (Food)', 'الجمال والعناية الشخصية', 'الموضة والأزياء (Fashion)'] },
      ],
    },
    {
      name: 'الخطوات',
      heading: 'الخطوات العملية',
      text: 'الخلاصة : اكتبوا هنا أهم فكرة يجب أن يتذكرها المشاهد.',
      layout: 'steps',
      items: [{ label: 'البحث' }, { label: 'التقييم' }, { label: 'الاختيار' }, { label: 'التنفيذ' }],
    },
  ],
};
