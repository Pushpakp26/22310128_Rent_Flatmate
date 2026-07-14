import { GoogleGenerativeAI } from '@google/generative-ai';

let model = null;

export function getGeminiModel() {
  if (model) return model;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[Gemini] GEMINI_API_KEY is not defined in environment variables. Fallback engine will be used.');
    return null;
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    model = genAI.getGenerativeModel({ 
      model: 'gemini-1.5-flash',
      generationConfig: { responseMimeType: "application/json" }
    });
    console.log('[Gemini] Gemini model initialized successfully.');
    return model;
  } catch (error) {
    console.error('[Gemini] Error initializing Gemini model:', error);
    return null;
  }
}
