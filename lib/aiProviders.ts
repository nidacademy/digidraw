/**
 * The AI services Generate with AI can use (server-safe, no browser APIs).
 *
 * One API key per service. A text provider writes the diagram; an image
 * provider fills the composition's `visual` nodes with a picture. Pollinations
 * does both with the same key. The user's choices live in the browser
 * (lib/aiSettings.ts) and are sent with each request to the app's own routes,
 * which call the provider (app/api/ai/*).
 */

import { KIE_DEFAULT_MODEL, KIE_MODELS } from '@/lib/kieModels';

export type ServiceId = 'gemini' | 'openrouter' | 'anthropic' | 'openai' | 'pollinations' | 'pexels' | 'kie';
export type TextProviderId = 'gemini' | 'openrouter' | 'anthropic' | 'openai' | 'pollinations';
export type ImageProviderId = 'pexels' | 'pollinations' | 'kie';

export interface ServiceInfo {
  id: ServiceId;
  name: string;
  /** What the key is used for, shown in Settings. */
  use: string;
  /** Where to create a key. */
  keyUrl: string;
  /** Placeholder for the key field. */
  keyHint: string;
}

export const SERVICES: ServiceInfo[] = [
  { id: 'gemini', name: 'Google Gemini', use: 'Diagram text. Without a key, the server key in .env.local is used.', keyUrl: 'https://aistudio.google.com/apikey', keyHint: 'AIza…' },
  { id: 'openrouter', name: 'OpenRouter', use: 'Diagram text, with hundreds of models behind one key.', keyUrl: 'https://openrouter.ai/keys', keyHint: 'sk-or-…' },
  { id: 'anthropic', name: 'Anthropic', use: 'Diagram text with Claude.', keyUrl: 'https://platform.claude.com/settings/keys', keyHint: 'sk-ant-…' },
  { id: 'openai', name: 'OpenAI', use: 'Diagram text with GPT models.', keyUrl: 'https://platform.openai.com/api-keys', keyHint: 'sk-…' },
  { id: 'pollinations', name: 'Pollinations', use: 'Diagram text and generated pictures. Use a secret key (sk_…).', keyUrl: 'https://enter.pollinations.ai', keyHint: 'sk_…' },
  { id: 'pexels', name: 'Pexels', use: 'Free stock photos for the picture boxes.', keyUrl: 'https://www.pexels.com/api/', keyHint: 'Pexels API key' },
  { id: 'kie', name: 'kie.ai', use: 'Generated pictures (Nano Banana and other image models).', keyUrl: 'https://kie.ai/api-key', keyHint: 'kie.ai API key' },
];

export interface TextProviderInfo {
  id: TextProviderId;
  name: string;
  /** Used when the model field is empty. */
  defaultModel: string;
  /** Offered in the model field before the key is tested. */
  suggestions: string[];
}

/**
 * Defaults favour fast models: one board is a single long JSON answer, and
 * slow "thinking" models make the dialog wait over a minute.
 */
export const TEXT_PROVIDERS: TextProviderInfo[] = [
  { id: 'gemini', name: 'Google Gemini', defaultModel: 'gemini-flash-lite-latest', suggestions: ['gemini-flash-lite-latest', 'gemini-3.1-flash-lite', 'gemini-flash-latest'] },
  { id: 'openrouter', name: 'OpenRouter', defaultModel: 'google/gemini-3.5-flash-lite', suggestions: ['google/gemini-3.5-flash-lite', 'openai/gpt-5.4-mini', 'anthropic/claude-haiku-5.5', 'anthropic/claude-sonnet-5.5'] },
  { id: 'anthropic', name: 'Anthropic (Claude)', defaultModel: 'claude-opus-5-5', suggestions: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'] },
  { id: 'openai', name: 'OpenAI', defaultModel: 'gpt-5.4-mini', suggestions: ['gpt-5.4-mini', 'gpt-5.4-nano'] },
  { id: 'pollinations', name: 'Pollinations', defaultModel: 'openai/gpt-5.4-nano', suggestions: ['openai/gpt-5.4-nano'] },
];

export interface ImageProviderInfo {
  id: ImageProviderId;
  name: string;
  description: string;
  /** Empty for providers without a model choice (Pexels). */
  defaultModel: string;
  suggestions: string[];
}

export const IMAGE_PROVIDERS: ImageProviderInfo[] = [
  { id: 'pexels', name: 'Pexels', description: 'Searches a matching stock photo.', defaultModel: '', suggestions: [] },
  { id: 'pollinations', name: 'Pollinations', description: 'Generates a picture (a few seconds each).', defaultModel: 'tongyi-mai/z-image-turbo', suggestions: ['tongyi-mai/z-image-turbo'] },
  // kie.ai has no model list API: its models are listed in lib/kieModels.ts.
  { id: 'kie', name: 'kie.ai', description: 'Generates a picture (10–60 s each).', defaultModel: KIE_DEFAULT_MODEL, suggestions: KIE_MODELS.map(m => m.id) },
];

export const getTextProvider = (id: unknown): TextProviderInfo => TEXT_PROVIDERS.find(p => p.id === id) ?? TEXT_PROVIDERS[0];
export const getImageProvider = (id: unknown): ImageProviderInfo | undefined => IMAGE_PROVIDERS.find(p => p.id === id);
export const isServiceId = (id: unknown): id is ServiceId => SERVICES.some(s => s.id === id);

/** What the browser sends to the routes for one provider. */
export interface ProviderRequest {
  id: string;
  apiKey?: string;
  model?: string;
  /** Tried after `model` when it is busy (auto switch). */
  fallbackModels?: string[];
}
