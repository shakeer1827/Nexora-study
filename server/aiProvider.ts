export class ServiceError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function getAIConfig(): AIConfig | null {
  const apiKey = (
    process.env.AI_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    ''
  ).trim();
  if (!apiKey) return null;

  const isGeminiKey = apiKey.startsWith('AIza');
  const defaultBaseUrl = 'https://generativelanguage.googleapis.com/v1beta/openai';
  const defaultModel = 'gemini-2.5-flash';

  const configuredBaseUrl = (process.env.AI_BASE_URL || '').trim();
  const baseUrl = (
    isGeminiKey && (!configuredBaseUrl || configuredBaseUrl.includes('groq.com'))
      ? defaultBaseUrl
      : configuredBaseUrl || defaultBaseUrl
  ).replace(/\/+$/, '');
  const model = (process.env.AI_MODEL || defaultModel).trim();
  return { apiKey, baseUrl, model };
}

export async function callOpenWeightLLM(
  messages: ChatMessageInput[],
  options?: { temperature?: number; maxTokens?: number; jsonMode?: boolean }
): Promise<string> {
  const cfg = getAIConfig();
  if (!cfg) {
    throw new ServiceError(
      503,
      'AI_NOT_CONFIGURED',
      'AI_API_KEY is missing in .env.local. Add a server-side AI_API_KEY (Groq, Together, OpenRouter, HuggingFace, or Ollama) and restart the server.'
    );
  }

  const body: Record<string, unknown> = {
    model: cfg.model,
    messages,
    temperature: options?.temperature ?? 0.5,
    max_tokens: options?.maxTokens ?? 2200,
  };

  if (options?.jsonMode) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new ServiceError(
      502,
      'AI_PROVIDER_ERROR',
      `AI provider returned HTTP ${res.status}. ${errText.slice(0, 300)}`
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawContent = data.choices?.[0]?.message?.content?.trim();
  const content = rawContent?.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!content) {
    throw new ServiceError(502, 'AI_EMPTY_RESPONSE', 'The AI model returned an empty response.');
  }

  return content;
}

export function extractJsonObject<T>(raw: string): T {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as T;
    }
    throw new ServiceError(502, 'AI_INVALID_JSON', 'Could not parse structured JSON from AI response.');
  }
}
