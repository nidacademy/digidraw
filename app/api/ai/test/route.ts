import { NextRequest, NextResponse } from 'next/server';
import { isServiceId } from '@/lib/aiProviders';
import { ProviderError, testKey } from '@/lib/aiServer';

/** Settings → AI integration → Test: checks a key and lists the models it can use. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const service = body?.service;
    const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
    if (!isServiceId(service) || !apiKey) {
      return NextResponse.json({ ok: false, message: 'Enter a key first.' }, { status: 400 });
    }
    return NextResponse.json(await testKey(service, apiKey));
  } catch (error) {
    const message =
      error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
        ? 'The service did not answer in time.'
        : error instanceof ProviderError
          ? error.message
          : 'Could not reach the service.';
    // Answer 200 so the Settings screen just shows the message.
    return NextResponse.json({ ok: false, message });
  }
}
