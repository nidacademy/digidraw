import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { NODE_KINDS, sanitizeDiagramSpec } from '@/lib/diagramSpec';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const systemInstruction = `You are an expert software architect. Turn the user's description into an architecture diagram.
Return nodes (the components) and edges (directed connections between them).
- Use 4 to 16 nodes. Keep labels short (max ~4 words; use \\n for a second line).
- Pick the closest kind for each node:
  client = browsers, mobile apps, end users; api = gateways, load balancers, reverse proxies;
  service = backend services, functions, workers; database = SQL/NoSQL stores;
  cache = Redis/Memcached/CDN caches; queue = message queues, event buses, streams;
  storage = object/file storage; external = third-party systems; note = annotations.
- Edges go in the direction of the request or data flow. Add a short label only when it adds meaning (protocol, event name).
- Mark asynchronous connections (events, queues) as dashed.
- Node ids must be unique short slugs; edges must reference existing ids.
Do not return coordinates: the app lays the diagram out.`;

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    nodes: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          kind: { type: Type.STRING, enum: [...NODE_KINDS] },
          label: { type: Type.STRING },
        },
        required: ['id', 'kind', 'label'],
      },
    },
    edges: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          from: { type: Type.STRING },
          to: { type: Type.STRING },
          label: { type: Type.STRING },
          dashed: { type: Type.BOOLEAN },
        },
        required: ['from', 'to'],
      },
    },
  },
  required: ['nodes', 'edges'],
};

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();
    if (!prompt || typeof prompt !== 'string') {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json({ error: 'GEMINI_API_KEY is not configured on the server.' }, { status: 500 });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt.slice(0, 4000),
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema,
      },
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(response.text || '{}');
    } catch {
      console.error('Failed to parse AI response:', response.text);
      return NextResponse.json({ error: 'The AI returned an invalid diagram. Please try again.' }, { status: 502 });
    }

    const spec = sanitizeDiagramSpec(parsed);
    if (spec.nodes.length === 0) {
      return NextResponse.json({ error: 'No diagram could be generated. Try a more specific description.' }, { status: 422 });
    }
    return NextResponse.json(spec);
  } catch (error: unknown) {
    console.error('AI diagram generation error:', error);
    const message = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
