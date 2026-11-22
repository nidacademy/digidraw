import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import type { DiagramSpec } from '@/lib/diagramSpec';
import { buildNidLesson, buildNidStrip } from '@/lib/nidStyle';
import { diagramToElements } from '@/lib/archShapes';
import { FRAMEWORK_TEMPLATES } from '@/lib/frameworkTemplates';
import { buildExampleStoryboard } from '@/lib/storyboard';
import { EXPLAINER_TEMPLATES } from '@/lib/explainerTemplates';

interface TemplateInfo {
  title: string;
  category: string;
  description: string;
  thumbnailColor: string;
  isFavorite?: boolean;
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
    title: 'Lesson (vertical)',
    category: 'Course',
    description:
      'A tall course page in the n8n-lesson style: unit title, numbered agenda, definition, labelled screenshot, terms and a recap formula.',
    thumbnailColor: 'bg-brand-500/10 text-brand-600',
    sizeLabel: 'Vertical page',
    build: buildNidLesson,
  },
  {
    title: 'Course Strip (slides)',
    category: 'Course',
    description:
      'Six numbered slides side by side, right to left, in the blog-course style: intro, idea tree, criteria, tools, chip map and steps.',
    thumbnailColor: 'bg-brand-500/10 text-brand-600',
    sizeLabel: '6 slides',
    build: buildNidStrip,
  },
  {
    title: 'Microservices Architecture',
    category: 'Software & Systems',
    description: 'Clients behind an API gateway, independent services with their own databases, and an event bus.',
    thumbnailColor: 'bg-indigo-500/10 text-indigo-500',
    isFavorite: true,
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
        { id: 'stripe', kind: 'external', label: 'Stripe' },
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
    isFavorite: true,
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
    title: 'AWS Serverless Event-Driven System',
    category: 'Software & Systems',
    description: 'CDN-fronted SPA, API Gateway + Lambda, DynamoDB, and async processing through EventBridge and SQS.',
    thumbnailColor: 'bg-amber-500/10 text-amber-500',
    spec: {
      nodes: [
        { id: 'client', kind: 'client', label: 'Browser' },
        { id: 'cdn', kind: 'storage', label: 'CloudFront + S3' },
        { id: 'apigw', kind: 'api', label: 'API Gateway' },
        { id: 'fn', kind: 'service', label: 'Lambda: API' },
        { id: 'ddb', kind: 'database', label: 'DynamoDB' },
        { id: 'eb', kind: 'queue', label: 'EventBridge' },
        { id: 'sqs', kind: 'queue', label: 'SQS' },
        { id: 'worker', kind: 'service', label: 'Lambda: Worker' },
        { id: 's3', kind: 'storage', label: 'S3 Reports' },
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
        { id: 'ci', kind: 'service', label: 'GitHub Actions' },
        { id: 'test', kind: 'service', label: 'Lint + Tests' },
        { id: 'build', kind: 'service', label: 'Docker Build' },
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
    description: 'WebSocket servers behind a load balancer, Redis pub/sub fan-out and durable message storage.',
    thumbnailColor: 'bg-violet-500/10 text-violet-500',
    spec: {
      nodes: [
        { id: 'c', kind: 'client', label: 'Chat Clients' },
        { id: 'lb', kind: 'api', label: 'Load Balancer' },
        { id: 'ws1', kind: 'service', label: 'WS Server 1' },
        { id: 'ws2', kind: 'service', label: 'WS Server 2' },
        { id: 'redis', kind: 'cache', label: 'Redis Pub/Sub' },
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
  {
    title: 'Product Launch Mind Map',
    category: 'Brainstorming',
    description: 'Central goal with workstreams branching out.',
    thumbnailColor: 'bg-teal-500/10 text-teal-500',
    spec: {
      nodes: [
        { id: 'goal', kind: 'note', label: 'Product Launch' },
        { id: 'mkt', kind: 'service', label: 'Marketing' },
        { id: 'eng', kind: 'service', label: 'Engineering' },
        { id: 'sales', kind: 'service', label: 'Sales' },
        { id: 'support', kind: 'service', label: 'Support' },
        { id: 'mkt1', kind: 'note', label: 'Landing page\nPress kit' },
        { id: 'eng1', kind: 'note', label: 'Feature freeze\nLoad testing' },
        { id: 'sales1', kind: 'note', label: 'Pricing\nDemo script' },
        { id: 'sup1', kind: 'note', label: 'Docs\nFAQ' },
      ],
      edges: [
        { from: 'goal', to: 'mkt' },
        { from: 'goal', to: 'eng' },
        { from: 'goal', to: 'sales' },
        { from: 'goal', to: 'support' },
        { from: 'mkt', to: 'mkt1' },
        { from: 'eng', to: 'eng1' },
        { from: 'sales', to: 'sales1' },
        { from: 'support', to: 'sup1' },
      ],
    },
  },
];

/** Every template: the framework library first, then the course and software templates. */
/** Video storyboard: one frame per scene (picture, narration, length); the narration doubles as speaker notes. */
const STORYBOARD_TEMPLATE: BoardTemplate = {
  title: 'Video Storyboard',
  category: 'Explainers',
  description: 'Plan a short explainer video scene by scene: what to draw, what to say and how long. Present it to rehearse, with the narration as speaker notes.',
  thumbnailColor: 'bg-rose-500/10 text-rose-500',
  sizeLabel: '6 scene frames',
  build: buildExampleStoryboard,
};

export const TEMPLATES: BoardTemplate[] = [...FRAMEWORK_TEMPLATES, ...EXPLAINER_TEMPLATES, STORYBOARD_TEMPLATE, ...BUILT_IN];

/** Category order for the Templates Library filters. */
export const TEMPLATE_CATEGORIES: string[] = [
  'Research & Analysis',
  'Strategy & Planning',
  'Planners & Productivity',
  'Agile Workflows',
  'Meetings & Workshops',
  'Brainstorming',
  'Diagramming',
  'Wireframes',
  'Education',
  'Explainers',
  'Icebreakers & Games',
  'Software & Systems',
  'Course',
].filter(c => TEMPLATES.some(t => t.category === c));

/** Fresh Excalidraw elements for a template (new ids on every call). */
export function templateElements(t: BoardTemplate): ExcalidrawElement[] {
  return t.spec ? (diagramToElements(t.spec) as ExcalidrawElement[]) : t.build();
}
