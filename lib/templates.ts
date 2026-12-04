import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { DiagramSpec } from '@/lib/diagramSpec';
import { buildNidLesson, buildNidStrip } from '@/lib/nidStyle';
import { diagramToElements } from '@/lib/archShapes';
import { FRAMEWORK_TEMPLATES } from '@/lib/frameworkTemplates';
import { EXPLAINER_TEMPLATES } from '@/lib/explainerTemplates';
import { DIAGRAM_TEMPLATES } from '@/lib/diagramTemplates';
import { ANSWER_TEMPLATES } from '@/lib/answerTemplates';
import { DIAGRAM_DESIGN_TEMPLATES } from '@/lib/diagramDesign';
import { buildYoutubeTemplate } from '@/lib/youtubeTemplate';
import type { CourseKind } from '@/lib/courseContent';

interface TemplateInfo {
  title: string;
  category: string;
  description: string;
  thumbnailColor: string;
  /**
   * Drawn by code from course content (lib/courseContent.ts): the AI then writes
   * the content itself, with as many pages and items as the subject needs,
   * instead of filling the sample's fixed text slots.
   */
  course?: CourseKind;
}

/**
 * A template is either an architecture diagram (`spec`, laid out by
 * lib/archShapes.ts) or free-form content built straight into Excalidraw
 * elements (`build`: the Nid Academy lesson layouts in lib/nidStyle.ts and the
 * framework boards of the Templates Library in lib/frameworkTemplates.ts).
 */
export type BoardTemplate = TemplateInfo &
  ({ spec: DiagramSpec; build?: never; sizeLabel?: never } | { build: () => ExcalidrawElement[]; sizeLabel: string; spec?: never });

const BUILT_IN: BoardTemplate[] = [
  {
    title: 'Video Course Handout',
    category: 'Course',
    description:
      'The Arabic video course handout: copper section labels, "Arabic - English" terms in navy, a contents list, pricing table, labelled screenshot, use-case tree and a bad/good prompt example. One frame per part.',
    thumbnailColor: 'bg-amber-500/10 text-amber-600',
    sizeLabel: '9 pages',
    course: 'handout',
    build: buildYoutubeTemplate,
  },
  {
    title: 'Lesson (vertical)',
    category: 'Course',
    description:
      'A tall course page in the Arabic lesson-board style: unit title, numbered agenda, definition, labelled screenshot, terms and a recap formula.',
    thumbnailColor: 'bg-brand-500/10 text-brand-600',
    sizeLabel: 'Vertical page',
    course: 'lesson',
    build: buildNidLesson,
  },
  {
    title: 'Course Strip (slides)',
    category: 'Course',
    description:
      'Six numbered slides side by side, right to left, in the blog-course style: intro, idea tree, criteria, tools, chip map and steps.',
    thumbnailColor: 'bg-brand-500/10 text-brand-600',
    sizeLabel: '6 slides',
    course: 'strip',
    build: buildNidStrip,
  },
  {
    title: 'Microservices Architecture',
    category: 'Software & Systems',
    description: 'Clients behind an API gateway, independent services with their own databases, and an event bus.',
    thumbnailColor: 'bg-indigo-500/10 text-indigo-500',
    spec: {
      nodes: [
        { id: 'web', kind: 'client', label: 'Web App' },
        { id: 'mobile', kind: 'client', label: 'Mobile App' },
        { id: 'gw', kind: 'api', label: 'API Gateway\n+ Auth' },
        { id: 'users', kind: 'service', label: 'User Service' },
        { id: 'orders', kind: 'service', label: 'Order Service' },
        { id: 'payments', kind: 'service', label: 'Payment Service' },
        { id: 'usersdb', kind: 'database', label: 'Users DB' },
        { id: 'ordersdb', kind: 'database', label: 'Orders DB' },
        { id: 'bus', kind: 'queue', label: 'Event Bus' },
        { id: 'stripe', kind: 'external', label: 'Payment\nProvider' },
        { id: 'notify', kind: 'service', label: 'Notification\nService' },
      ],
      edges: [
        { from: 'web', to: 'gw', label: 'HTTPS' },
        { from: 'mobile', to: 'gw', label: 'HTTPS' },
        { from: 'gw', to: 'users' },
        { from: 'gw', to: 'orders' },
        { from: 'gw', to: 'payments' },
        { from: 'users', to: 'usersdb' },
        { from: 'orders', to: 'ordersdb' },
        { from: 'orders', to: 'bus', label: 'OrderPlaced', dashed: true },
        { from: 'payments', to: 'stripe' },
        { from: 'bus', to: 'notify', dashed: true },
      ],
    },
  },
  {
    title: 'OAuth 2.0 Authorization Code Flow',
    category: 'Software & Systems',
    description: 'The standard login flow: redirect, consent, code exchange and an authenticated API call.',
    thumbnailColor: 'bg-emerald-500/10 text-emerald-500',
    spec: {
      nodes: [
        { id: 'user', kind: 'client', label: 'User Browser', x: 0, y: 0 },
        { id: 'app', kind: 'service', label: 'Client App\n(backend)', x: 360, y: 0 },
        { id: 'auth', kind: 'api', label: 'Authorization\nServer', x: 760, y: 0 },
        { id: 'api', kind: 'service', label: 'Resource API', x: 760, y: 260 },
        { id: 'n1', kind: 'note', label: '1. Login click → redirect\n2. Consent → auth code\n3. Code → access token\n4. Call API with token', x: 0, y: 220, width: 260, height: 120 },
      ],
      edges: [
        { from: 'user', to: 'app', label: '1. login' },
        { from: 'app', to: 'auth', label: '2. authorize' },
        { from: 'auth', to: 'app', label: '3. code / token', dashed: true },
        { from: 'app', to: 'api', label: '4. Bearer token' },
      ],
    },
  },
  {
    title: 'Serverless Event-Driven System',
    category: 'Software & Systems',
    description: 'CDN-fronted web app, an API gateway with serverless functions, a NoSQL database, and async processing through an event bus and a queue.',
    thumbnailColor: 'bg-amber-500/10 text-amber-500',
    spec: {
      nodes: [
        { id: 'client', kind: 'client', label: 'Browser' },
        { id: 'cdn', kind: 'storage', label: 'CDN + File\nStorage' },
        { id: 'apigw', kind: 'api', label: 'API Gateway' },
        { id: 'fn', kind: 'service', label: 'Function: API' },
        { id: 'ddb', kind: 'database', label: 'NoSQL\nDatabase' },
        { id: 'eb', kind: 'queue', label: 'Event Bus' },
        { id: 'sqs', kind: 'queue', label: 'Queue' },
        { id: 'worker', kind: 'service', label: 'Function:\nWorker' },
        { id: 's3', kind: 'storage', label: 'Report\nStorage' },
      ],
      edges: [
        { from: 'client', to: 'cdn' },
        { from: 'client', to: 'apigw' },
        { from: 'apigw', to: 'fn' },
        { from: 'fn', to: 'ddb' },
        { from: 'fn', to: 'eb', dashed: true },
        { from: 'eb', to: 'sqs', dashed: true },
        { from: 'sqs', to: 'worker' },
        { from: 'worker', to: 's3' },
      ],
    },
  },
  {
    title: 'E-Commerce Database Schema',
    category: 'Software & Systems',
    description: 'Core tables for a store and their one-to-many relationships.',
    thumbnailColor: 'bg-rose-500/10 text-rose-500',
    spec: {
      nodes: [
        { id: 'users', kind: 'database', label: 'users\nid · email · name', width: 220, height: 110 },
        { id: 'orders', kind: 'database', label: 'orders\nid · user_id · total\nstatus', width: 220, height: 120 },
        { id: 'items', kind: 'database', label: 'order_items\norder_id · product_id\nqty · price', width: 240, height: 120 },
        { id: 'products', kind: 'database', label: 'products\nid · sku · name\nprice · stock', width: 220, height: 120 },
        { id: 'payments', kind: 'database', label: 'payments\nid · order_id\nprovider · status', width: 220, height: 120 },
      ],
      edges: [
        { from: 'users', to: 'orders', label: '1 : N' },
        { from: 'orders', to: 'items', label: '1 : N' },
        { from: 'products', to: 'items', label: '1 : N' },
        { from: 'orders', to: 'payments', label: '1 : N' },
      ],
    },
  },
  {
    title: 'CI/CD Pipeline',
    category: 'Software & Systems',
    description: 'From git push to production: tests, container build, registry and staged deploys.',
    thumbnailColor: 'bg-sky-500/10 text-sky-500',
    spec: {
      nodes: [
        { id: 'git', kind: 'client', label: 'git push' },
        { id: 'ci', kind: 'service', label: 'CI Server' },
        { id: 'test', kind: 'service', label: 'Lint + Tests' },
        { id: 'build', kind: 'service', label: 'Container\nBuild' },
        { id: 'reg', kind: 'storage', label: 'Container\nRegistry' },
        { id: 'stg', kind: 'external', label: 'Staging' },
        { id: 'prod', kind: 'external', label: 'Production' },
      ],
      edges: [
        { from: 'git', to: 'ci' },
        { from: 'ci', to: 'test' },
        { from: 'test', to: 'build' },
        { from: 'build', to: 'reg' },
        { from: 'reg', to: 'stg', label: 'auto' },
        { from: 'stg', to: 'prod', label: 'approve', dashed: true },
      ],
    },
  },
  {
    title: 'Real-time Chat Architecture',
    category: 'Software & Systems',
    description: 'WebSocket servers behind a load balancer, pub/sub fan-out and durable message storage.',
    thumbnailColor: 'bg-violet-500/10 text-violet-500',
    spec: {
      nodes: [
        { id: 'c', kind: 'client', label: 'Chat Clients' },
        { id: 'lb', kind: 'api', label: 'Load Balancer' },
        { id: 'ws1', kind: 'service', label: 'WS Server 1' },
        { id: 'ws2', kind: 'service', label: 'WS Server 2' },
        { id: 'redis', kind: 'cache', label: 'Pub/Sub\nCache' },
        { id: 'store', kind: 'database', label: 'Messages DB' },
      ],
      edges: [
        { from: 'c', to: 'lb', label: 'WebSocket' },
        { from: 'lb', to: 'ws1' },
        { from: 'lb', to: 'ws2' },
        { from: 'ws1', to: 'redis' },
        { from: 'ws2', to: 'redis' },
        { from: 'redis', to: 'store', dashed: true },
      ],
    },
  },
  {
    title: 'Mobile App Screen Flow',
    category: 'Software & Systems',
    description: 'User journey through the main screens of a shopping app.',
    thumbnailColor: 'bg-purple-500/10 text-purple-500',
    spec: {
      nodes: [
        { id: 'splash', kind: 'client', label: 'Splash', width: 120, height: 200 },
        { id: 'login', kind: 'client', label: 'Login', width: 120, height: 200 },
        { id: 'home', kind: 'client', label: 'Home Feed', width: 120, height: 200 },
        { id: 'product', kind: 'client', label: 'Product', width: 120, height: 200 },
        { id: 'cart', kind: 'client', label: 'Cart', width: 120, height: 200 },
        { id: 'checkout', kind: 'client', label: 'Checkout', width: 120, height: 200 },
      ],
      edges: [
        { from: 'splash', to: 'login' },
        { from: 'login', to: 'home' },
        { from: 'home', to: 'product', label: 'tap' },
        { from: 'product', to: 'cart', label: 'add' },
        { from: 'cart', to: 'checkout' },
      ],
    },
  },
];

/** Every template: the framework library and diagram types first, then editorial boards, answers, diagnosis and stories, then the rest. */
export const TEMPLATES: BoardTemplate[] = [...FRAMEWORK_TEMPLATES, ...DIAGRAM_TEMPLATES, ...DIAGRAM_DESIGN_TEMPLATES, ...ANSWER_TEMPLATES, ...EXPLAINER_TEMPLATES, ...BUILT_IN];

/** Category order for the Templates Library filters. */
export const TEMPLATE_CATEGORIES: string[] = [
  'Diagramming',
  'Diagram Design',
  'One-page answers',
  'Architecture Diagnosis',
  'Story walkthroughs',
  'Explainers',
  'Software & Systems',
  'Course',
].filter(c => TEMPLATES.some(t => t.category === c));

/** Fresh Excalidraw elements for a template (new ids on every call). */
export function templateElements(t: BoardTemplate): ExcalidrawElement[] {
  return t.spec ? (diagramToElements(t.spec) as ExcalidrawElement[]) : t.build();
}
