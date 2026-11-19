/**
 * The user's AI choices (Settings → AI integration), kept in this browser's
 * localStorage. They are not part of the board backup, so exporting boards
 * never exports API keys.
 */
import {
  getImageProvider,
  getTextProvider,
  isServiceId,
  type ImageProviderId,
  type ProviderRequest,
  type ServiceId,
  type TextProviderId,
} from '@/lib/aiProviders';

const KEY = 'archdraw_ai_settings_v1';

export interface AiSettings {
  keys: Partial<Record<ServiceId, string>>;
  textProvider: TextProviderId;
  /** Model per text provider; empty = the provider's default. */
  textModels: Partial<Record<TextProviderId, string>>;
  imageProvider: ImageProviderId | 'none';
  imageModels: Partial<Record<ImageProviderId, string>>;
}

export const DEFAULT_AI_SETTINGS: AiSettings = {
  keys: {},
  textProvider: 'gemini',
  textModels: {},
  imageProvider: 'none',
  imageModels: {},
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
    return {
      keys: strings<ServiceId>(raw.keys, isServiceId),
      textProvider: getTextProvider(raw.textProvider).id,
      textModels: strings<TextProviderId>(raw.textModels, k => getTextProvider(k).id === k),
      imageProvider: getImageProvider(raw.imageProvider)?.id ?? 'none',
      imageModels: strings<ImageProviderId>(raw.imageModels, k => !!getImageProvider(k)),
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

/** Text providers that can run: Gemini also works with the server's .env key. */
export const needsKey = (s: AiSettings) => s.textProvider !== 'gemini' && !s.keys[s.textProvider];
