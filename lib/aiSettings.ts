/**
 * The user's AI choices (Settings → AI integration), kept in this browser's
 * localStorage. They are not part of the board backup, so exporting boards
 * never exports API keys.
 */
import {
  getImageProvider,
  getTextProvider,
  IMAGE_PROVIDERS,
  isServiceId,
  TEXT_PROVIDERS,
  type ImageProviderId,
  type ProviderRequest,
  type ServiceId,
  type TextProviderId,
} from '@/lib/aiProviders';

const KEY = 'skairo_ai_settings_v1';

export interface AiSettings {
  keys: Partial<Record<ServiceId, string>>;
  textProvider: TextProviderId;
  /** Model per text provider; empty = the provider's default. */
  textModels: Partial<Record<TextProviderId, string>>;
  imageProvider: ImageProviderId | 'none';
  imageModels: Partial<Record<ImageProviderId, string>>;
  /** When the chosen service or model is busy, move on to the next one instead of failing. */
  autoSwitch: boolean;
  /** Models each key can use, loaded when the key is added (not secret, just a cache). */
  modelLists: Partial<Record<ServiceId, { text: string[]; image: string[] }>>;
  /** MODEL_LISTS_VERSION when the lists were loaded; older lists are loaded again. */
  modelListsVersion: number;
}

/** Bump when the way model lists are read changes (2: Pollinations without video / SVG models, every kie.ai model). */
export const MODEL_LISTS_VERSION = 2;

export const DEFAULT_AI_SETTINGS: AiSettings = {
  keys: {},
  textProvider: 'gemini',
  textModels: {},
  imageProvider: 'none',
  imageModels: {},
  autoSwitch: true,
  modelLists: {},
  modelListsVersion: MODEL_LISTS_VERSION,
};

const strings = <K extends string>(raw: unknown, ok: (k: string) => boolean): Partial<Record<K, string>> => {
  const out: Partial<Record<K, string>> = {};
  if (raw && typeof raw === 'object') {
    for (const [k, v] of Object.entries(raw)) if (ok(k) && typeof v === 'string' && v.trim()) out[k as K] = v.trim();
  }
  return out;
};

export function loadAiSettings(): AiSettings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((m): m is string => typeof m === 'string').slice(0, 1000) : []);
    const modelLists: AiSettings['modelLists'] = {};
    if (raw.modelLists && typeof raw.modelLists === 'object') {
      for (const [k, v] of Object.entries(raw.modelLists as Record<string, { text?: unknown; image?: unknown }>)) {
        if (isServiceId(k) && v && typeof v === 'object') modelLists[k] = { text: list(v.text), image: list(v.image) };
      }
    }
    return {
      keys: strings<ServiceId>(raw.keys, isServiceId),
      textProvider: getTextProvider(raw.textProvider).id,
      textModels: strings<TextProviderId>(raw.textModels, k => getTextProvider(k).id === k),
      imageProvider: getImageProvider(raw.imageProvider)?.id ?? 'none',
      imageModels: strings<ImageProviderId>(raw.imageModels, k => !!getImageProvider(k)),
      autoSwitch: raw.autoSwitch !== false,
      modelLists,
      modelListsVersion: typeof raw.modelListsVersion === 'number' ? raw.modelListsVersion : 1,
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAiSettings(settings: AiSettings): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

/** The text provider to send with a generation request. */
export function textProviderRequest(s: AiSettings): ProviderRequest {
  const id = s.textProvider;
  return { id, apiKey: s.keys[id], model: s.textModels[id] || getTextProvider(id).defaultModel };
}

/** The image provider to send, or null when pictures are off or have no key. */
export function imageProviderRequest(s: AiSettings): ProviderRequest | null {
  if (s.imageProvider === 'none') return null;
  const info = getImageProvider(s.imageProvider);
  const apiKey = s.keys[s.imageProvider];
  if (!info || !apiKey) return null;
  return { id: info.id, apiKey, model: s.imageModels[info.id] || info.defaultModel || undefined };
}

/**
 * The text services to try, in order: the chosen one (its model, then up to two
 * of its other suggested models), then every other service with a key, then
 * Gemini on the server's .env key (skipped by the server when there is none).
 * Without auto switch, only the chosen model.
 */
export function textProviderChain(s: AiSettings): ProviderRequest[] {
  const first = textProviderRequest(s);
  if (!s.autoSwitch) return [first];
  const info = getTextProvider(first.id);
  const chain: ProviderRequest[] = [
    { ...first, fallbackModels: info.suggestions.filter(m => m !== first.model).slice(0, 2) },
  ];
  for (const p of TEXT_PROVIDERS) {
    if (p.id === first.id || !s.keys[p.id]) continue;
    chain.push({ id: p.id, apiKey: s.keys[p.id], model: s.textModels[p.id] || p.defaultModel });
  }
  if (!chain.some(p => p.id === 'gemini')) chain.push({ id: 'gemini' });
  return chain;
}

/** The picture services to try, in order: the chosen one, then (auto switch) the others with a key. */
export function imageProviderChain(s: AiSettings): ProviderRequest[] | null {
  const first = imageProviderRequest(s);
  if (!first) return null;
  if (!s.autoSwitch) return [first];
  const rest = IMAGE_PROVIDERS.filter(p => p.id !== first.id && s.keys[p.id]).map(p => ({
    id: p.id,
    apiKey: s.keys[p.id],
    model: s.imageModels[p.id] || p.defaultModel || undefined,
  }));
  return [first, ...rest];
}

/** Text providers that can run: Gemini also works with the server's .env key. */
export const needsKey = (s: AiSettings) => s.textProvider !== 'gemini' && !s.keys[s.textProvider];
