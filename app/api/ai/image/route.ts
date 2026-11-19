import { NextRequest, NextResponse } from 'next/server';
import { generateImage, ProviderError } from '@/lib/aiServer';

/**
 * One picture for a `visual` node: a stock photo (Pexels) or a generated image
 * (Pollinations, kie.ai), returned inline as a data URL so the editor can store
 * it like a pasted image.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const p = body?.provider;
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const query = str(body?.query, 100);
    const prompt = str(body?.prompt, 1000) || query;
    if (!p || typeof p !== 'object' || !prompt) {
      return NextResponse.json({ error: 'A provider and a description are required.' }, { status: 400 });
    }
    const image = await generateImage({ id: str(p.id, 40), apiKey: str(p.apiKey, 400), model: str(p.model, 120) || undefined }, query || prompt, prompt);
    return NextResponse.json(image);
  } catch (error) {
    const status = error instanceof ProviderError && error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Could not get the picture.';
    if (status >= 500) console.error('AI image error:', message);
    return NextResponse.json({ error: message }, { status });
  }
}
