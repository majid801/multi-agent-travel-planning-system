import { GoogleGenAI, ThinkingLevel, type GenerateContentResponse } from '@google/genai';
import type { SourceCitation } from '../src/types/travel.ts';

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';
export const LITE_GEMINI_MODEL = 'gemini-3.1-flash-lite';

export async function withRetry<T>(
  fn: () => Promise<T>,
  attempts = 4,
  baseDelayMs = 1000
): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        throw err;
      }
      if (i < attempts - 1) {
        const jitter = Math.floor(Math.random() * 400);
        await new Promise((resolve) =>
          setTimeout(resolve, baseDelayMs * Math.pow(1.8, i) + jitter)
        );
      }
    }
  }
  throw lastError;
}

export function extractGroundingSources(
  response: GenerateContentResponse,
  agentName: string
): SourceCitation[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const citations: SourceCitation[] = [];

  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title;
    if (typeof uri === 'string' && uri.startsWith('http') && !seen.has(uri)) {
      seen.add(uri);
      let domain = '';
      try {
        domain = new URL(uri).hostname.replace(/^www\./, '');
      } catch {
        domain = '';
      }
      citations.push({
        title: typeof title === 'string' && title.trim() ? title.trim() : domain || 'Web Source',
        url: uri,
        domain,
        agent: agentName,
      });
    }
  }
  return citations.slice(0, 8);
}

export function parseJsonFromText<T>(rawText: string | undefined): T {
  if (!rawText) {
    throw new Error('Empty response received from AI model.');
  }
  const cleaned = rawText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const startIdx = cleaned.indexOf('{');
    const endIdx = cleaned.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      return JSON.parse(cleaned.slice(startIdx, endIdx + 1)) as T;
    }
    const arrStart = cleaned.indexOf('[');
    const arrEnd = cleaned.lastIndexOf(']');
    if (arrStart !== -1 && arrEnd > arrStart) {
      return JSON.parse(cleaned.slice(arrStart, arrEnd + 1)) as T;
    }
    throw new Error('Could not parse structured JSON from AI response.');
  }
}

export async function generateStructuredJson<T>(params: {
  systemInstruction: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  thinkingLevel?: ThinkingLevel;
  model?: string;
}): Promise<T> {
  const ai = getGeminiClient();
  const targetModel = params.model || DEFAULT_GEMINI_MODEL;
  const runModel = async (m: string) => {
    const response = await withRetry(() =>
      ai.models.generateContent({
        model: m,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          ...(m === DEFAULT_GEMINI_MODEL
            ? { thinkingConfig: { thinkingLevel: params.thinkingLevel ?? ThinkingLevel.LOW } }
            : {}),
        },
      })
    );
    return parseJsonFromText<T>(response.text);
  };

  try {
    return await runModel(targetModel);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      targetModel !== LITE_GEMINI_MODEL &&
      (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('503') || msg.includes('UNAVAILABLE'))
    ) {
      return await runModel(LITE_GEMINI_MODEL);
    }
    throw err;
  }
}

export async function generateGroundedJson<T>(params: {
  agentName: string;
  systemInstruction: string;
  prompt: string;
  fallbackSchema: Record<string, unknown>;
  model?: string;
}): Promise<{ data: T; sources: SourceCitation[] }> {
  const ai = getGeminiClient();
  const targetModel = params.model || DEFAULT_GEMINI_MODEL;

  try {
    const groundedPromise = ai.models.generateContent({
      model: targetModel,
      contents:
        `${params.prompt}\n\nReturn ONLY valid JSON matching the requested fields. Do not include markdown fences or commentary outside JSON.`,
      config: {
        systemInstruction: params.systemInstruction,
        tools: [{ googleSearch: {} }],
        ...(targetModel === DEFAULT_GEMINI_MODEL
          ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
          : {}),
      },
    });
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Grounded search timeout')), 10000)
    );
    const groundedResp = await Promise.race([groundedPromise, timeoutPromise]);

    const sources = extractGroundingSources(groundedResp, params.agentName);
    try {
      const parsed = parseJsonFromText<T>(groundedResp.text);
      return { data: parsed, sources };
    } catch {
      const normalized = await generateStructuredJson<T>({
        model: LITE_GEMINI_MODEL,
        systemInstruction:
          'Convert the provided research notes into clean JSON strictly matching the schema. Preserve all factual details without inventing live prices or availability.',
        prompt: `Research notes:\n${groundedResp.text ?? ''}`,
        responseSchema: params.fallbackSchema,
      });
      return { data: normalized, sources };
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
      throw err;
    }
    const structured = await generateStructuredJson<T>({
      model: LITE_GEMINI_MODEL,
      systemInstruction: params.systemInstruction,
      prompt: params.prompt,
      responseSchema: params.fallbackSchema,
    });
    return { data: structured, sources: [] };
  }
}
