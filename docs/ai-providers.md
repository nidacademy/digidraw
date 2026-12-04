# AI providers

**Generate with AI** uses two kinds of service, set in **Settings → AI integration**:

- a **text** service that plans and writes the diagram (required), and
- an optional **picture** service that fills the picture boxes.

Keys are stored only in this browser or the Mac app (`skairo_ai_settings_v1`) and are not part of backups.

## Text services

| Service | Default model | Notes |
|---|---|---|
| Google Gemini | `gemini-flash-lite-latest` | Via `@google/genai`. Without a key in Settings, the server uses `GEMINI_API_KEY` / `GEMINI_MODEL` from `.env.local`. 45 s per attempt. |
| OpenRouter | `google/gemini-3.5-flash-lite` | OpenAI-style chat completions; any model id on OpenRouter works. |
| Anthropic | `claude-opus-5-5` | Via `@anthropic-ai/sdk`, effort `low`, server-side refusal fallback on 5.x models. |
| OpenAI | `gpt-5.4-mini` | Chat completions with JSON mode. |
| Pollinations | `openai/gpt-5.4-nano` | Needs a secret key (`sk_…`). |

All text calls ask for JSON in the prompt, allow 16k output tokens, and retry on 429/5xx, cut-offs and invalid JSON. Non-Gemini services get 90 s per attempt. If a model rejects JSON mode, the request is repeated without it.

## Picture services

| Service | Default model | How it works |
|---|---|---|
| Pexels | | Searches a stock photo with the node's English description. |
| Pollinations | `tongyi-mai/z-image-turbo` | Generates a 16:9 picture (a few seconds). |
| kie.ai | `google/nano-banana` | Creates a task and polls until it is done (10–60 s). Any of the 40 text-to-image models in `lib/kieModels.ts` can be chosen. |

With a picture service selected, the prompt asks the model for 1–3 `visual` nodes, each with an English `image` description. The editor asks `/api/ai/image` for each one (at most 6) and places the picture inside its box. If some pictures fail, the board is still inserted and the dialog shows what failed.

## AI Pen

The AI Pen (`/api/ai/write`) uses the same text service and key as Generate with AI. Its answers are short (up to 4k tokens, 30 s per attempt for Gemini, 60 s for others), with the same retries.

## Testing a key

**Test** next to a key calls `/api/ai/test`, which makes a cheap request to the service (a model list or balance) and, where possible, lists the models the key can use. It always answers with `{ ok, message }`.

## Length and languages

| Length | Effect |
|---|---|
| Short | Few sections and nodes |
| Standard | Default |
| Detailed | Most content; usually 35–50 s with an expansion pass |

Languages: same as the description, English, Arabic, French, Spanish. Arabic switches the layouts to right to left.

## Adding a provider

1. Add the service to `SERVICES` and `TEXT_PROVIDERS` or `IMAGE_PROVIDERS` in `lib/aiProviders.ts`.
2. Implement the call in `lib/aiServer.ts` (`textProvider` or `generateImage`) and its check in `testKey`.
3. The settings screen and the dialog pick it up from those lists.
