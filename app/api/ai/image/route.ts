import { NextRequest, NextResponse } from 'next/server';
import { generateImageChain, ProviderError, readProviders } from '@/lib/aiServer';

/**
 * One picture for a `visual` node: a stock photo (Pexels) or a generated image
 * (Pollinations, kie.ai), returned inline as a data URL so the editor can store
 * it like a pasted image. With auto switch the browser sends several services.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const providers = body?.providers || body?.provider ? readProviders(body) : [];
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const query = str(body?.query, 100);
    const prompt = str(body?.prompt, 1000) || query;
    if (!providers.length || !prompt) {
      return NextResponse.json({ error: 'A provider and a description are required.' }, { status: 400 });
    }
    // Several services (auto switch): the first that returns a picture wins.
    const image = await generateImageChain(providers, query || prompt, prompt);
    return NextResponse.json(image);
  } catch (error) {
    const status = error instanceof ProviderError && error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
    const message = error instanceof Error ? error.message : 'Could not get the picture.';
    if (status >= 500) console.error('AI image error:', message);
    return NextResponse.json({ error: message }, { status });
  }
}
