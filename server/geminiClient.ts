import { GoogleGenAI } from '@google/genai';

const USER_AGENT_HEADER = { 'User-Agent': 'aistudio-build' };

let cachedKey = '';
let sharedAi: GoogleGenAI | null = null;
let sharedMediaBetaAi: GoogleGenAI | null = null;
let sharedAudioAi: GoogleGenAI | null = null;

export function getApiKey(): string {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  if (!key || key === 'MY_GEMINI_API_KEY') {
    return '';
  }
  return key;
}

export function isGeminiConfigured(): boolean {
  return getApiKey().length > 0;
}

function ensureClients(): {
  ai: GoogleGenAI;
  mediaBetaAi: GoogleGenAI;
  audioAi: GoogleGenAI;
} {
  const apiKey = getApiKey();
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your server environment variables and restart.',
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  if (!sharedAi || !sharedMediaBetaAi || !sharedAudioAi || cachedKey !== apiKey) {
    cachedKey = apiKey;
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: USER_AGENT_HEADER,
      },
    });
    sharedMediaBetaAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 300_000,
        headers: USER_AGENT_HEADER,
      },
    });
    sharedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        timeout: 120_000,
        headers: USER_AGENT_HEADER,
      },
    });
  }

  return {
    ai: sharedAi,
    mediaBetaAi: sharedMediaBetaAi,
    audioAi: sharedAudioAi,
  };
}

export function getAiClient(): GoogleGenAI {
  return ensureClients().ai;
}

export function getMediaBetaAiClient(): GoogleGenAI {
  return ensureClients().mediaBetaAi;
}

export function getAudioAiClient(): GoogleGenAI {
  return ensureClients().audioAi;
}

export interface NormalizedAIError {
  status: number;
  code: string;
  error: string;
  hint?: string;
}

export function normalizeAIError(err: unknown): NormalizedAIError {
  if (err && typeof err === 'object') {
    const e = err as {
      message?: string;
      status?: number;
      statusCode?: number;
      code?: string;
      name?: string;
    };
    const msg = String(e.message ?? 'Unexpected AI service error.');
    const rawStatus = typeof e.status === 'number' ? e.status : typeof e.statusCode === 'number' ? e.statusCode : 0;

    if (e.code === 'MISSING_API_KEY') {
      return {
        status: 503,
        code: 'MISSING_API_KEY',
        error: 'Server API credentials are not configured.',
        hint: 'Set GEMINI_API_KEY in your server environment variables (never in frontend code) and restart the server.',
      };
    }

    if (e.name === 'AbortError' || /aborted|timeout|timed out/i.test(msg)) {
      return {
        status: 504,
        code: 'TIMEOUT',
        error: 'The AI request timed out before finishing.',
        hint: 'Try a shorter prompt, smaller file, or retry in a moment.',
      };
    }

    if (rawStatus === 401 || rawStatus === 403 || /API_KEY_INVALID|permission denied|unauthenticated/i.test(msg)) {
      return {
        status: rawStatus === 401 ? 401 : 403,
        code: 'INVALID_OR_RESTRICTED_KEY',
        error: 'The server Gemini API key was rejected or lacks access to this model.',
        hint: 'Check that GEMINI_API_KEY is valid and enabled for the selected model.',
      };
    }

    if (rawStatus === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(msg)) {
      return {
        status: 429,
        code: 'QUOTA_OR_BILLING_REQUIRED',
        error: 'Rate limit reached or this model requires a billing-enabled API key.',
        hint: 'Wait briefly and retry, or switch to a free-tier model (like Gemini Helium) or a billing-enabled key.',
      };
    }

    if (rawStatus === 404 || /NOT_FOUND|model.*not found/i.test(msg)) {
      return {
        status: 404,
        code: 'MODEL_UNAVAILABLE',
        error: 'The selected model is currently unavailable on the configured API endpoint.',
        hint: 'Try another supported model from Settings.',
      };
    }

    if (/PROHIBITED_CONTENT|SAFETY|blocked/i.test(msg)) {
      return {
        status: 400,
        code: 'CONTENT_BLOCKED',
        error: 'The request was blocked by safety filters.',
        hint: 'Adjust the prompt or attachment and try again.',
      };
    }

    if (rawStatus === 400 || /INVALID_ARGUMENT/i.test(msg)) {
      return {
        status: 400,
        code: 'BAD_REQUEST',
        error: sanitizeErrorMessage(msg),
        hint: 'Check your selected options (aspect ratio, size, duration, or attachment format).',
      };
    }

    return {
      status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 502,
      code: e.code ?? 'UPSTREAM_ERROR',
      error: sanitizeErrorMessage(msg),
    };
  }

  return {
    status: 500,
    code: 'INTERNAL_ERROR',
    error: 'An unexpected error occurred while processing the AI request.',
  };
}

function sanitizeErrorMessage(msg: string): string {
  // Never accidentally leak API keys in error responses
  return msg
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]')
    .replace(/key=[0-9A-Za-z_-]+/gi, 'key=[REDACTED]')
    .slice(0, 400);
}
