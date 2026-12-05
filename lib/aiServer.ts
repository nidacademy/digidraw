/**
 * Server-only calls to the AI providers (used by app/api/ai/*).
 * Keys come from the request (the user's Settings) and only go to the
 * provider's own fixed host. Gemini falls back to GEMINI_API_KEY.
 */
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import { getImageProvider, getTextProvider, type ProviderRequest, type ServiceId, type TextProviderId } from '@/lib/aiProviders';
import { KIE_MODELS, kieTaskBody } from '@/lib/kieModels';

/** An HTTP-ish failure from a provider, with a message fit for the dialog. */
export class ProviderError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

/** The answer was cut off at the token limit (or looped until it). */
export class TruncatedError extends Error {
  status = 502;
}

export interface TextCall {
  system: string;
  user: string;
  maxTokens: number;
  timeoutMs: number;
}

export interface TextProvider {
  id: TextProviderId;
  name: string;
  /** Models tried in order on retryable failures. */
  models: string[];
  call(model: string, req: TextCall): Promise<string>;
}

/** The chosen model first, then its fallbacks (auto switch), at most three. */
const modelList = (req: ProviderRequest, fallback: string, extra: string[] = []) =>
  [...new Set([req.model || fallback, ...(req.fallbackModels ?? []), ...extra])].filter(Boolean).slice(0, 3);

const isTimeout = (e: unknown) => {
  // AbortSignal.timeout rejects with a DOMException, which is not always an Error subclass.
  const name = (e as { name?: unknown })?.name;
  return name === 'AbortError' || name === 'TimeoutError';
};

/** Read an error body from a fetch Response and throw it as a ProviderError. */
async function fail(name: string, res: Response): Promise<never> {
  let message = `${res.status} ${res.statusText}`;
  try {
    const body = await res.json();
    const m = body?.error?.message ?? body?.error ?? body?.message ?? body?.msg;
    if (typeof m === 'string' && m) message = m;
  } catch {
    /* not JSON */
  }
  throw new ProviderError(`${name}: ${message}`, res.status);
}

/* ------------------------------ Text ------------------------------ */

function gemini(req: ProviderRequest): TextProvider {
  const apiKey = req.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ProviderError('AI is not set up yet: add a Gemini key in Settings → AI integration, or GEMINI_API_KEY in .env.local.', 400);
  }
  const ai = new GoogleGenAI({ apiKey });
  // Flash-Lite answers in seconds; `-latest` follows Google's current one. The second model is a fallback when it is overloaded.
  const first = req.model || process.env.GEMINI_MODEL || 'gemini-flash-lite-latest';
  return {
    id: 'gemini',
    name: 'Gemini',
    models: modelList(req, first, ['gemini-3.1-flash-lite']),
    async call(model, { system, user, maxTokens, timeoutMs }) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: user,
          config: {
            systemInstruction: system,
            // No responseSchema: with one, Flash-Lite loops on Arabic text (see SHAPE in lib/aiOptions.ts).
            responseMimeType: 'application/json',
            maxOutputTokens: maxTokens,
            abortSignal: AbortSignal.timeout(timeoutMs),
          },
        });
        if (response.candidates?.[0]?.finishReason === 'MAX_TOKENS') throw new TruncatedError('The AI answer was cut off.');
        return response.text || '';
      } catch (error) {
        if (error instanceof TruncatedError) throw error;
        if (isTimeout(error)) throw new ProviderError('Gemini took too long to answer.', 504);
        // Gemini errors carry a JSON body in `message`.
        const raw = error instanceof Error ? error.message : String(error);
        try {
          const body = JSON.parse(raw)?.error;
          if (body?.message) throw new ProviderError(`Gemini: ${body.message}`, Number(body.code) || undefined);
        } catch (e) {
          if (e instanceof ProviderError) throw e;
        }
        const status = (error as { status?: number })?.status;
        throw new ProviderError(`Gemini: ${raw}`, typeof status === 'number' ? status : undefined);
      }
    },
  };
}

/** The readable part of an Anthropic API error (its message embeds the raw JSON body). */
const anthropicMessage = (error: InstanceType<typeof Anthropic.APIError>) =>
  (error.error as { error?: { message?: string } } | undefined)?.error?.message || error.message;

/** Claude models with `output_config.effort` (4.6 and later). */
const CLAUDE_EFFORT = /^claude-(fable|mythos|opus|sonnet|haiku)-(5|4-[6-9])/;
/** Models where Anthropic recommends the server-side refusal fallback. */
const CLAUDE_FALLBACK = /^claude-(fable-5-[12]|opus-5(-5)?|sonnet-5-5)$/;

function anthropic(req: ProviderRequest): TextProvider {
  if (!req.apiKey) throw new ProviderError('Add your Anthropic key in Settings → AI integration.', 400);
  // The SDK retries 429/5xx itself; the route's own retry loop handles the rest.
  const client = new Anthropic({ apiKey: req.apiKey, maxRetries: 1 });
  return {
    id: 'anthropic',
    name: 'Claude',
    models: modelList(req, getTextProvider('anthropic').defaultModel),
    async call(model, { system, user, maxTokens, timeoutMs }) {
      try {
        const fallback = CLAUDE_FALLBACK.test(model);
        const message = await client.beta.messages.create(
          {
            model,
            max_tokens: maxTokens,
            system,
            messages: [{ role: 'user', content: user }],
            // One long JSON answer the user waits for: low effort keeps it fast.
            ...(CLAUDE_EFFORT.test(model) ? { output_config: { effort: 'low' as const } } : {}),
            ...(fallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
          },
          { timeout: timeoutMs },
        );
        if (message.stop_reason === 'max_tokens') throw new TruncatedError('The AI answer was cut off.');
        if (message.stop_reason === 'refusal') throw new ProviderError('Claude declined this description. Try rephrasing it.', 422);
        return message.content.map(b => (b.type === 'text' ? b.text : '')).join('');
      } catch (error) {
        if (error instanceof TruncatedError || error instanceof ProviderError) throw error;
        if (error instanceof Anthropic.APIConnectionTimeoutError) throw new ProviderError('Claude took too long to answer.', 504);
        if (error instanceof Anthropic.APIError) {
          throw new ProviderError(`Claude: ${anthropicMessage(error)}`, error.status);
        }
        throw error;
      }
    },
  };
}

interface OpenAiStyle {
  id: 'openai' | 'openrouter' | 'pollinations';
  name: string;
  url: string;
  /** OpenAI's own API wants max_completion_tokens; the others accept max_tokens. */
  tokenField: 'max_tokens' | 'max_completion_tokens';
  headers?: Record<string, string>;
}

const OPENAI_STYLE: Record<OpenAiStyle['id'], OpenAiStyle> = {
  openai: { id: 'openai', name: 'OpenAI', url: 'https://api.openai.com/v1/chat/completions', tokenField: 'max_completion_tokens' },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    tokenField: 'max_tokens',
    // App attribution on openrouter.ai (optional).
    headers: { 'X-Title': 'DigiDraw' },
  },
  pollinations: { id: 'pollinations', name: 'Pollinations', url: 'https://gen.pollinations.ai/v1/chat/completions', tokenField: 'max_tokens' },
};

/** OpenAI reasoning models think before answering; keep that short. */
const OPENAI_REASONING = /^(gpt-5|o\d)/;

function openAiStyle(cfg: OpenAiStyle, req: ProviderRequest): TextProvider {
  if (!req.apiKey) throw new ProviderError(`Add your ${cfg.name} key in Settings → AI integration.`, 400);
  // Some models behind OpenRouter / Pollinations reject json_object: drop it after the first refusal.
  let jsonMode = true;
  return {
    id: cfg.id,
    name: cfg.name,
    models: modelList(req, getTextProvider(cfg.id).defaultModel),
    async call(model, { system, user, maxTokens, timeoutMs }) {
      for (;;) {
        let res: Response;
        try {
          res = await fetch(cfg.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${req.apiKey}`, ...cfg.headers },
            body: JSON.stringify({
              model,
              messages: [
                { role: 'system', content: system },
                { role: 'user', content: user },
              ],
              [cfg.tokenField]: maxTokens,
              ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
              ...(cfg.id === 'openai' && OPENAI_REASONING.test(model) ? { reasoning_effort: 'low' } : {}),
            }),
            signal: AbortSignal.timeout(timeoutMs),
          });
        } catch (error) {
          if (isTimeout(error)) throw new ProviderError(`${cfg.name} took too long to answer.`, 504);
          throw new ProviderError(`${cfg.name}: could not connect.`, 502);
        }
        if (!res.ok) {
          if (jsonMode && res.status === 400) {
            const text = await res.clone().text();
            if (/response_format|json_object|json mode/i.test(text)) {
              jsonMode = false;
              continue;
            }
          }
          await fail(cfg.name, res);
        }
        const data = await res.json();
        const choice = data?.choices?.[0];
        if (choice?.finish_reason === 'length') throw new TruncatedError('The AI answer was cut off.');
        const content = choice?.message?.content;
        if (typeof content !== 'string') throw new ProviderError(`${cfg.name} returned no text.`, 502);
        return content;
      }
    },
  };
}

export function textProvider(req: ProviderRequest): TextProvider {
  const id = getTextProvider(req.id).id;
  switch (id) {
    case 'gemini':
      return gemini(req);
    case 'anthropic':
      return anthropic(req);
    default:
      return openAiStyle(OPENAI_STYLE[id], req);
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * The providers a request asks for, in order: `providers` (auto switch) or the
 * older single `provider`. Gemini alone when neither is sent.
 */
export function readProviders(body: unknown, fallbackId = 'gemini'): ProviderRequest[] {
  const b = (body ?? {}) as { providers?: unknown; provider?: unknown };
  const raw = Array.isArray(b.providers) ? b.providers : b.provider ? [b.provider] : [{ id: fallbackId }];
  return raw
    .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
    .slice(0, 8)
    .map(p => ({
      id: str(p.id, 40) || fallbackId,
      apiKey: str(p.apiKey, 400) || undefined,
      model: str(p.model, 120) || undefined,
      fallbackModels: Array.isArray(p.fallbackModels) ? p.fallbackModels.map(m => str(m, 120)).filter(Boolean).slice(0, 3) : undefined,
    }));
}

/**
 * The text providers that can run, in order (one per service). Ones without a
 * key are left out; when none can run, the first one's error is thrown.
 */
export function textChain(reqs: ProviderRequest[]): TextProvider[] {
  const chain: TextProvider[] = [];
  let firstError: unknown;
  for (const req of reqs) {
    try {
      const p = textProvider(req);
      if (!chain.some(c => c.id === p.id)) chain.push(p);
    } catch (error) {
      firstError ??= error;
    }
  }
  if (!chain.length) throw firstError ?? new ProviderError('No AI service is set up.', 400);
  return chain;
}

/**
 * Parse a model's JSON answer. Models without a JSON mode sometimes wrap it
 * in ``` fences or add a sentence around it.
 */
export function parseModelJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(t);
  } catch {
    const a = t.indexOf('{');
    const b = t.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new SyntaxError('No JSON object in the answer');
  }
}

/* ------------------------------ Images ------------------------------ */

export interface ImageResult {
  dataURL: string;
  mimeType: string;
  /** Credit line (Pexels photographer). */
  credit?: string;
}

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

/** Download an image the provider returned as a URL and inline it as a data URL. */
async function download(url: string, name: string): Promise<ImageResult> {
  if (!/^https:\/\//i.test(url)) throw new ProviderError(`${name} returned an invalid image address.`, 502);
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new ProviderError(`${name}: could not download the picture (${res.status}).`, 502);
  const mimeType = (res.headers.get('content-type') || '').split(';')[0].trim() || 'image/jpeg';
  if (!IMAGE_TYPES.has(mimeType)) throw new ProviderError(`${name} returned a ${mimeType} file, not a picture.`, 502);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_IMAGE_BYTES) throw new ProviderError(`${name} returned a picture larger than 6 MB.`, 502);
  return { dataURL: `data:${mimeType};base64,${buf.toString('base64')}`, mimeType };
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function pexels(apiKey: string, query: string): Promise<ImageResult> {
  const url = `https://api.pexels.com/v1/search?${new URLSearchParams({ query, per_page: '1', orientation: 'landscape' })}`;
  const res = await fetch(url, { headers: { Authorization: apiKey }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) await fail('Pexels', res);
  const photo = (await res.json())?.photos?.[0];
  const src: unknown = photo?.src?.large ?? photo?.src?.medium;
  if (typeof src !== 'string') throw new ProviderError(`Pexels found no photo for "${query}".`, 404);
  const image = await download(src, 'Pexels');
  return { ...image, credit: typeof photo?.photographer === 'string' ? `Photo: ${photo.photographer} / Pexels` : 'Pexels' };
}

async function pollinationsImage(apiKey: string, model: string, prompt: string): Promise<ImageResult> {
  const res = await fetch('https://gen.pollinations.ai/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, prompt, size: '1024x576', n: 1 }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) await fail('Pollinations', res);
  const item = (await res.json())?.data?.[0];
  if (typeof item?.b64_json === 'string') return { dataURL: `data:image/png;base64,${item.b64_json}`, mimeType: 'image/png' };
  if (typeof item?.url === 'string') return download(item.url, 'Pollinations');
  throw new ProviderError('Pollinations returned no picture.', 502);
}

/** kie.ai jobs are asynchronous: create a task, then poll until it is done. */
async function kieImage(apiKey: string, model: string, prompt: string): Promise<ImageResult> {
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
  const created = await fetch('https://api.kie.ai/api/v1/jobs/createTask', {
    method: 'POST',
    headers,
    // Each model names its size and format fields differently (lib/kieModels.ts).
    body: JSON.stringify(kieTaskBody(model, prompt)),
    signal: AbortSignal.timeout(20_000),
  });
  if (!created.ok) await fail('kie.ai', created);
  // kie.ai answers HTTP 200 with its own `code` field.
  const body = await created.json();
  const taskId = body?.data?.taskId;
  if (body?.code !== 200 || typeof taskId !== 'string') throw new ProviderError(`kie.ai: ${body?.msg || 'could not start the picture.'}`, Number(body?.code) || 502);

  const deadline = Date.now() + 110_000;
  for (let wait = 2500; Date.now() < deadline; wait = Math.min(wait * 1.3, 6000)) {
    await sleep(wait);
    const res = await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?${new URLSearchParams({ taskId })}`, {
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) continue;
    const info = (await res.json())?.data;
    if (info?.state === 'fail') throw new ProviderError(`kie.ai: ${info.failMsg || 'the picture failed.'}`, 502);
    if (info?.state === 'success') {
      let urls: unknown;
      try {
        urls = JSON.parse(info.resultJson || '{}')?.resultUrls;
      } catch {
        /* fall through */
      }
      const url = Array.isArray(urls) ? urls[0] : undefined;
      if (typeof url !== 'string') throw new ProviderError('kie.ai returned no picture.', 502);
      return download(url, 'kie.ai');
    }
  }
  throw new ProviderError('kie.ai took too long to make the picture.', 504);
}

/** `query`: a short search phrase (Pexels); `prompt`: a fuller description (generators). */
export async function generateImage(req: ProviderRequest, query: string, prompt: string): Promise<ImageResult> {
  const info = getImageProvider(req.id);
  if (!info) throw new ProviderError('Unknown picture provider.', 400);
  if (!req.apiKey) throw new ProviderError(`Add your ${info.name} key in Settings → AI integration.`, 400);
  const model = req.model || info.defaultModel;
  switch (info.id) {
    case 'pexels':
      return pexels(req.apiKey, query);
    case 'pollinations':
      return pollinationsImage(req.apiKey, model, prompt);
    case 'kie':
      return kieImage(req.apiKey, model, prompt);
  }
}

/**
 * Try each picture service in order (auto switch) until one returns a picture:
 * a busy generator or a stock search without a match moves on to the next.
 * The first error is thrown when all fail.
 */
export async function generateImageChain(reqs: ProviderRequest[], query: string, prompt: string): Promise<ImageResult & { provider: string }> {
  let firstError: unknown;
  for (const req of reqs) {
    try {
      return { ...(await generateImage(req, query, prompt)), provider: req.id };
    } catch (error) {
      firstError ??= error;
      if (reqs.length > 1) console.warn('AI picture (%s) failed, switching:', req.id, error instanceof Error ? error.message : error);
    }
  }
  throw firstError ?? new ProviderError('No picture service is set up.', 400);
}

/* ------------------------------ Key test ------------------------------ */

export interface KeyTest {
  ok: boolean;
  message: string;
  /** Text model ids the key can use (Settings' model pickers). */
  models?: string[];
  /** Picture model ids. */
  imageModels?: string[];
}

const ids = (list: unknown, field = 'id'): string[] =>
  Array.isArray(list) ? list.map(m => (m as Record<string, unknown>)?.[field]).filter((x): x is string => typeof x === 'string') : [];

/**
 * Pollinations' public model lists, kept to what DigiDraw can use: text models
 * that answer chat completions, and picture models that return a still raster
 * picture from /v1/images/generations (its "image" list also holds video,
 * vector (SVG) and animated GIF models, which a picture box can't show).
 */
function pollinationsModels(list: unknown, kind: 'text' | 'image'): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const m of list as Record<string, unknown>[]) {
    const name = m?.name;
    if (typeof name !== 'string') continue;
    const outputs = Array.isArray(m.output_modalities) ? m.output_modalities : [];
    const endpoints = Array.isArray(m.supported_endpoints) ? m.supported_endpoints : [];
    if (kind === 'text') {
      if (outputs.includes('text') && (!endpoints.length || endpoints.includes('/v1/chat/completions'))) out.push(name);
      continue;
    }
    const about = `${name} ${typeof m.description === 'string' ? m.description : ''}`.toLowerCase();
    const still = outputs.length === 1 && outputs[0] === 'image' && !/\bsvg\b|vector|\bgif\b|animated|video/.test(about);
    if (still && (!endpoints.length || endpoints.includes('/v1/images/generations'))) out.push(name);
  }
  return out;
}

/** Check a key with a cheap call and list the models it can use. */
export async function testKey(service: ServiceId, apiKey: string): Promise<KeyTest> {
  const get = (url: string, headers: Record<string, string>) => fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  switch (service) {
    case 'gemini': {
      const res = await get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { 'x-goog-api-key': apiKey });
      if (!res.ok) await fail('Gemini', res);
      // Only models that write text: no embeddings, speech, live audio or picture models.
      const list = ((await res.json())?.models ?? []) as { name?: unknown; supportedGenerationMethods?: unknown }[];
      const models = list
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map(m => String(m.name ?? '').replace(/^models\//, ''))
        .filter(m => m.startsWith('gemini') && !/embedding|tts|image|banana|audio|live|aqa|robotics|computer-use/.test(m));
      return { ok: true, message: 'Key works.', models };
    }
    case 'anthropic': {
      const client = new Anthropic({ apiKey, maxRetries: 0 });
      try {
        const page = await client.models.list({ limit: 100 });
        return { ok: true, message: 'Key works.', models: page.data.map(m => m.id) };
      } catch (error) {
        if (error instanceof Anthropic.APIError) throw new ProviderError(`Anthropic: ${anthropicMessage(error)}`, error.status);
        throw error;
      }
    }
    case 'openai': {
      const res = await get('https://api.openai.com/v1/models', { Authorization: `Bearer ${apiKey}` });
      if (!res.ok) await fail('OpenAI', res);
      const models = ids((await res.json())?.data).filter(m => /^(gpt|o\d|chatgpt)/.test(m) && !/audio|realtime|tts|transcribe|image|search/.test(m));
      return { ok: true, message: 'Key works.', models: models.sort() };
    }
    case 'openrouter': {
      const res = await get('https://openrouter.ai/api/v1/key', { Authorization: `Bearer ${apiKey}` });
      if (!res.ok) await fail('OpenRouter', res);
      const list = await get('https://openrouter.ai/api/v1/models', {});
      const data = list.ok ? (((await list.json())?.data ?? []) as { id?: unknown; architecture?: { output_modalities?: unknown } }[]) : [];
      // Text-writing models only (some only make pictures or audio); `:free` variants are left out.
      const models = data
        .filter(m => {
          const out = m.architecture?.output_modalities;
          return !Array.isArray(out) || out.includes('text');
        })
        .map(m => m.id)
        .filter((m): m is string => typeof m === 'string' && !m.includes(':'));
      return { ok: true, message: 'Key works.', models };
    }
    case 'pollinations': {
      // Model lists are public and some text models answer without a key, so check the account instead.
      const res = await get('https://gen.pollinations.ai/account/balance', { Authorization: `Bearer ${apiKey}` });
      // 403: a valid key without the account:usage permission.
      if (!res.ok && res.status !== 403) await fail('Pollinations', res);
      const balance = res.ok ? (await res.json().catch(() => null))?.balance : undefined;
      const [text, image] = await Promise.all(
        (['text', 'image'] as const).map(async kind => {
          const r = await get(`https://gen.pollinations.ai/${kind}/models`, {});
          return r.ok ? pollinationsModels(await r.json(), kind) : [];
        }),
      );
      return { ok: true, message: typeof balance === 'number' ? `Key works: ${balance} pollen left.` : 'Key works.', models: text, imageModels: image };
    }
    case 'pexels': {
      const res = await get('https://api.pexels.com/v1/search?query=office&per_page=1', { Authorization: apiKey });
      if (!res.ok) await fail('Pexels', res);
      return { ok: true, message: 'Key works.' };
    }
    case 'kie': {
      const res = await get('https://api.kie.ai/api/v1/chat/credit', { Authorization: `Bearer ${apiKey}` });
      if (!res.ok) await fail('kie.ai', res);
      const body = await res.json();
      if (body?.code !== 200) throw new ProviderError(`kie.ai: ${body?.msg || 'key rejected.'}`, Number(body?.code) || 401);
      // kie.ai has no model list API: offer every text-to-image model from its docs (lib/kieModels.ts).
      return {
        ok: true,
        message: typeof body.data === 'number' ? `Key works: ${body.data} credits left.` : 'Key works.',
        imageModels: KIE_MODELS.map(m => m.id),
      };
    }
  }
}

/* --------------------------- JSON with auto switch --------------------------- */

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const statusOf = (error: unknown) => {
  const s = (error as { status?: unknown })?.status;
  return typeof s === 'number' ? s : undefined;
};
/** Busy, overloaded, too slow, cut off or invalid JSON: worth another model. */
export const isBusy = (error: unknown) => {
  const code = statusOf(error);
  return !!code && RETRYABLE_STATUS.has(code);
};

export interface ChainCall extends Omit<TextCall, 'timeoutMs'> {
  /** Cut-off per attempt; providers differ (Gemini Flash-Lite answers in seconds). */
  timeoutFor: (p: TextProvider) => number;
  /** At most this many attempts (default 8). */
  tries?: number;
  /** Don't start another attempt after this time (Date.now() ms). */
  deadline?: number;
}

export interface ChainAnswer {
  json: unknown;
  provider: TextProvider;
  model: string;
  /** Answered by another model or service than the first choice. */
  switched: boolean;
}

/**
 * Ask for a JSON answer, moving down the chain (each provider's models, then
 * the next provider) when a model is busy. A model that fails for another
 * reason (unknown model, bad request) is not tried again; a key or account
 * problem (401/402/403), a refusal or an unknown error skips its whole
 * provider. One provider with one
 * model is simply retried, since overloads are often brief. When everything
 * fails, the first error is thrown: it names the user's own choice.
 */
export async function askChain(chain: TextProvider[], req: ChainCall): Promise<ChainAnswer> {
  const plan = chain.flatMap(p => p.models.map(model => ({ p, model })));
  for (let i = 0; plan.length < 3; i++) plan.push(plan[i]);
  const attempts = plan.slice(0, req.tries ?? 8);
  const skipped = new Set<TextProvider>();
  const dead = new Set<string>(); // provider + model that failed for good
  const keyOf = (a: { p: TextProvider; model: string }) => `${a.p.id}\n${a.model}`;
  let firstError: unknown;
  let prev: (typeof attempts)[number] | undefined;
  for (let i = 0; i < attempts.length; i++) {
    const a = attempts[i];
    if (skipped.has(a.p) || dead.has(keyOf(a))) continue;
    if (prev && req.deadline && Date.now() > req.deadline) break;
    // The same model again: give it a moment.
    if (prev && prev.p === a.p && prev.model === a.model) await new Promise(r => setTimeout(r, 800 * i));
    prev = a;
    try {
      const text = await a.p.call(a.model, { ...req, timeoutMs: req.timeoutFor(a.p) });
      let json: unknown;
      try {
        json = parseModelJson(text || '{}');
      } catch {
        console.error('Failed to parse %s (%s) response:', a.p.name, a.model, text?.slice(0, 300));
        throw new TruncatedError('The AI returned invalid JSON.');
      }
      return { json, provider: a.p, model: a.model, switched: a.p !== chain[0] || a.model !== chain[0].models[0] };
    } catch (error) {
      firstError ??= error;
      const code = statusOf(error);
      if (!code || [401, 402, 403, 422].includes(code)) skipped.add(a.p);
      else if (!isBusy(error)) dead.add(keyOf(a));
      const more = attempts.slice(i + 1).some(n => !skipped.has(n.p) && !dead.has(keyOf(n)));
      if (more) console.warn('AI %s (%s) failed, switching:', a.p.name, a.model, error instanceof Error ? error.message : error);
    }
  }
  throw firstError;
}
