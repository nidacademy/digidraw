/**
 * kie.ai text-to-image models (server-safe). kie.ai has no API that lists its
 * models, so they are listed here from its documentation (docs.kie.ai/market,
 * checked 2026-12). Every model is called through POST /api/v1/jobs/createTask,
 * but each names its fields differently: `input` builds the right ones for a
 * landscape (16:9, or the nearest the model offers) picture at its smallest
 * resolution, which is enough for a picture box and costs the fewest credits.
 * A model typed by hand that is not listed gets `{ prompt, aspect_ratio: '16:9' }`.
 * To add a model, add an entry; nothing else changes.
 */

type Extra = Record<string, string>;

export interface KieModel {
  /** The id saved in Settings (usually the `model` string itself). */
  id: string;
  /** Name shown in the picker. */
  name: string;
  /** Picker group. */
  group: string;
  /** Top-level `model` sent to kie.ai, when it differs from `id` (Flux Kontext). */
  model?: string;
  /** Fields besides `prompt`. */
  extra: Extra;
  /** The prompt's maximum length on this model. */
  maxPrompt?: number;
}

const WIDE: Extra = { aspect_ratio: '16:9' };

export const KIE_MODELS: KieModel[] = [
  // Google
  { id: 'google/nano-banana', name: 'Nano Banana', group: 'Google', extra: { ...WIDE, output_format: 'jpeg' } },
  { id: 'nano-banana-2', name: 'Nano Banana 2', group: 'Google', extra: { ...WIDE, resolution: '1K', output_format: 'jpg' } },
  { id: 'nano-banana-2-1', name: 'Nano Banana 2.1', group: 'Google', extra: { ...WIDE, resolution: '1K', output_format: 'jpg' } },
  { id: 'nano-banana-2-lite', name: 'Nano Banana 2 Lite', group: 'Google', extra: WIDE },
  { id: 'nano-banana-pro', name: 'Nano Banana Pro', group: 'Google', extra: { ...WIDE, resolution: '1K', output_format: 'jpg' } },
  { id: 'google/imagen4-fast', name: 'Imagen 4 Fast', group: 'Google', extra: WIDE },
  { id: 'google/imagen4', name: 'Imagen 4', group: 'Google', extra: WIDE },
  { id: 'google/imagen4-ultra', name: 'Imagen 4 Ultra', group: 'Google', extra: WIDE },
  // OpenAI
  { id: 'gpt-image-2-6/economy-text-to-image', name: 'GPT Image 2.6 Economy', group: 'OpenAI', extra: { ...WIDE, output_format: 'png' } },
  { id: 'gpt-image-2-6/flare-text-to-image', name: 'GPT Image 2.6 Flare', group: 'OpenAI', extra: { ...WIDE, resolution: '1K', output_format: 'jpeg' } },
  { id: 'gpt-image-2-6/sunburst-text-to-image', name: 'GPT Image 2.6 Sunburst', group: 'OpenAI', extra: { ...WIDE, resolution: '1K', output_format: 'jpeg' } },
  { id: 'gpt-image-2-5-flare-text-to-image', name: 'GPT Image 2.5 Flare', group: 'OpenAI', extra: { ...WIDE, resolution: '1K' } },
  { id: 'gpt-image-2-5-sunburst-text-to-image', name: 'GPT Image 2.5 Sunburst', group: 'OpenAI', extra: { ...WIDE, resolution: '1K' } },
  { id: 'gpt-image-2-text-to-image', name: 'GPT Image 2', group: 'OpenAI', extra: { ...WIDE, resolution: '1K' } },
  { id: 'gpt-image/1.5-text-to-image', name: 'GPT Image 1.5 (3:2)', group: 'OpenAI', extra: { aspect_ratio: '3:2', quality: 'medium' } },
  { id: '4o-image-api', name: 'GPT-4o Image (3:2)', group: 'OpenAI', extra: { size: '3:2' } },
  // ByteDance
  { id: 'seedream/5-5-text-to-image', name: 'Seedream 5.5', group: 'ByteDance Seedream', extra: { ...WIDE, size: '1K', output_format: 'jpeg' } },
  { id: 'seedream/5-pro-text-to-image', name: 'Seedream 5.0 Pro', group: 'ByteDance Seedream', extra: { ...WIDE, quality: 'basic', output_format: 'jpeg' } },
  { id: 'seedream/5-flash-text-to-image', name: 'Seedream 5.0 Flash', group: 'ByteDance Seedream', extra: { ...WIDE, output_format: 'jpeg' } },
  { id: 'seedream/5-lite-text-to-image', name: 'Seedream 5.0 Lite', group: 'ByteDance Seedream', extra: { ...WIDE, quality: 'basic', output_format: 'jpeg' }, maxPrompt: 2995 },
  { id: 'seedream/4.5-text-to-image', name: 'Seedream 4.5', group: 'ByteDance Seedream', extra: { ...WIDE, quality: 'basic' }, maxPrompt: 3000 },
  { id: 'bytedance/seedream-v4-text-to-image', name: 'Seedream 4.0', group: 'ByteDance Seedream', extra: { image_size: 'landscape_16_9', image_resolution: '1K' } },
  // Black Forest Labs
  { id: 'flux-3/klein-text-to-image', name: 'FLUX 3 Klein', group: 'Flux', extra: { ...WIDE, resolution: '1K', output_format: 'jpeg' } },
  { id: 'flux-2/pro-text-to-image', name: 'Flux 2 Pro', group: 'Flux', extra: { ...WIDE, resolution: '1K' } },
  { id: 'flux-2/flex-text-to-image', name: 'Flux 2 Flex', group: 'Flux', extra: { ...WIDE, resolution: '1K' } },
  { id: 'flux-kontext-pro', name: 'Flux Kontext Pro (English prompts)', group: 'Flux', model: 'flux1-kontext', extra: { ...WIDE, output_format: 'jpeg', model: 'flux-kontext-pro' } },
  { id: 'flux-kontext-max', name: 'Flux Kontext Max (English prompts)', group: 'Flux', model: 'flux1-kontext', extra: { ...WIDE, output_format: 'jpeg', model: 'flux-kontext-max' } },
  // Qwen
  { id: 'qwen3/pro-text-to-image', name: 'Qwen3 Pro', group: 'Qwen', extra: { image_size: '16:9', resolution: '1K', output_format: 'jpeg' } },
  { id: 'qwen3/text-to-image', name: 'Qwen3', group: 'Qwen', extra: { image_size: '16:9', resolution: '1K', output_format: 'jpeg' } },
  { id: 'qwen2-1/text-to-image', name: 'Qwen 2.1', group: 'Qwen', extra: { ...WIDE, resolution: '1K', output_format: 'jpeg' } },
  { id: 'qwen2/text-to-image', name: 'Qwen2', group: 'Qwen', extra: { image_size: '16:9', output_format: 'jpeg' } },
  { id: 'qwen/text-to-image', name: 'Qwen Image', group: 'Qwen', extra: { image_size: 'landscape_16_9', output_format: 'jpeg' } },
  // xAI
  { id: 'grok-imagine-image-2-0/text-to-image', name: 'Grok Imagine Image 2.0', group: 'xAI Grok', extra: WIDE },
  { id: 'grok-imagine/text-to-image', name: 'Grok Imagine', group: 'xAI Grok', extra: WIDE },
  // Others
  { id: 'ideogram/v3-text-to-image', name: 'Ideogram V3 (good with text)', group: 'Others', extra: { image_size: 'landscape_16_9' } },
  { id: 'kling-4-0/image', name: 'Kling 4.0 Image', group: 'Others', extra: { ...WIDE, resolution: '2k' } },
  { id: 'minimax-h3/text-to-image', name: 'MiniMax H3', group: 'Others', extra: { ...WIDE, resolution: '1K', output_format: 'jpeg' } },
  { id: 'wan/2-7-image-pro', name: 'Wan 2.7 Image Pro', group: 'Others', extra: { ...WIDE, resolution: '1K' } },
  { id: 'wan/2-7-image', name: 'Wan 2.7 Image', group: 'Others', extra: { ...WIDE, resolution: '1K' } },
  { id: 'z-image', name: 'Z-Image', group: 'Others', extra: WIDE, maxPrompt: 1000 },
];

export const KIE_DEFAULT_MODEL = 'google/nano-banana';

export const getKieModel = (id: string): KieModel | undefined => KIE_MODELS.find(m => m.id === id);

/** The createTask body for `id`. */
export function kieTaskBody(id: string, prompt: string): { model: string; input: Record<string, string> } {
  const m = getKieModel(id);
  const text = prompt.slice(0, m?.maxPrompt ?? 5000);
  if (!m) return { model: id, input: { prompt: text, ...WIDE } };
  return { model: m.model ?? m.id, input: { prompt: text, ...m.extra } };
}
