import { GoogleGenAI } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { prompt } = await req.json();

    if (!prompt) {
      return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
    }

    const systemInstruction = `You are an expert software architect and system designer. The user wants to generate whiteboard diagram elements based on their prompt.
Return ONLY valid JSON in the following exact format with no markdown formatting or backticks around the json:
{
  "elements": [
    {
      "id": "node-1",
      "type": "server" | "db" | "cloud" | "client" | "api" | "rectangle" | "sticky",
      "x": number,
      "y": number,
      "width": number,
      "height": number,
      "strokeColor": string (hex),
      "backgroundColor": string (hex),
      "text": string,
      "seed": number
    }
  ],
  "connectors": [
    {
      "id": "conn-1",
      "type": "arrow",
      "x": number,
      "y": number,
      "width": number,
      "height": number,
      "strokeColor": string,
      "seed": number,
      "points": [{"x": 0, "y": 0}, {"x": number, "y": number}]
    }
  ]
}
Ensure coordinates are well-spaced (e.g. nodes placed in a clean layout with 200px gaps), width around 120-160, height around 80-100. Generate between 4 to 12 relevant elements and arrows.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      }
    });

    const text = response.text || '{}';
    let data;
    try {
      // Clean potential markdown fences if any
      const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
      data = JSON.parse(cleaned);
    } catch (e) {
      console.error('Failed to parse AI response:', text);
      return NextResponse.json({ error: 'Failed to parse AI diagram JSON' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (error: any) {
    console.error('AI diagram generation error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
