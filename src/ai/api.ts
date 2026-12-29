import type {
  APIErrorPayload,
  AIAttachment,
  PublicAIConfig,
  VideoJobState,
} from './types';

export class AIClientError extends Error {
  code?: string;
  hint?: string;
  status: number;

  constructor(message: string, status: number, code?: string, hint?: string) {
    super(message);
    this.name = 'AIClientError';
    this.status = status;
    this.code = code;
    this.hint = hint;
  }
}

async function parseErrorResponse(res: Response): Promise<AIClientError> {
  try {
    const data = (await res.json()) as Partial<APIErrorPayload>;
    return new AIClientError(
      data.error || `Request failed with HTTP ${res.status}`,
      res.status,
      data.code,
      data.hint,
    );
  } catch {
    return new AIClientError(`Request failed with HTTP ${res.status}`, res.status);
  }
}

export async function fetchAIConfig(): Promise<PublicAIConfig> {
  const res = await fetch('/api/ai/config', { cache: 'no-store' });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as PublicAIConfig;
}

export interface StreamChatOptions {
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
    attachments?: Array<Pick<AIAttachment, 'name' | 'mimeType' | 'data' | 'kind' | 'textContent'>>;
  }>;
  model?: string;
  systemInstruction?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  language: 'id' | 'en';
  signal: AbortSignal;
  onDelta: (text: string) => void;
}

export async function streamChatCompletion(
  opts: StreamChatOptions,
): Promise<{ model?: string; completed: boolean }> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: opts.signal,
    body: JSON.stringify({
      messages: opts.messages,
      model: opts.model,
      systemInstruction: opts.systemInstruction,
      thinkingLevel: opts.thinkingLevel,
      language: opts.language,
    }),
  });

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new AIClientError('Streaming response body is unavailable.', 500);
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let resolvedModel = opts.model;
  let completed = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const chunks = buffer.split('\n\n');
    buffer = chunks.pop() ?? '';

    for (const rawEvent of chunks) {
      const lines = rawEvent.split('\n');
      let eventType = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataStr += line.slice(5).trim();
        }
      }
      if (!dataStr) continue;

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(dataStr) as Record<string, unknown>;
      } catch {
        continue;
      }

      if (eventType === 'delta' && typeof payload.text === 'string') {
        opts.onDelta(payload.text);
      } else if (eventType === 'error') {
        throw new AIClientError(
          String(payload.error ?? 'Streaming error'),
          Number(payload.status ?? 502),
          typeof payload.code === 'string' ? payload.code : undefined,
          typeof payload.hint === 'string' ? payload.hint : undefined,
        );
      } else if (eventType === 'done') {
        if (typeof payload.model === 'string') resolvedModel = payload.model;
        completed = Boolean(payload.completed);
      }
    }
  }

  return { model: resolvedModel, completed };
}

export interface GenerateImageParams {
  prompt: string;
  negativePrompt?: string;
  mode: string;
  style?: string;
  model?: string;
  aspectRatio: string;
  imageSize?: '1K' | '2K' | '4K';
  count: number;
  referenceImage?: {
    mimeType: string;
    data: string;
  };
}

export interface GenerateImageResponse {
  model: string;
  images: Array<{
    id: string;
    mimeType: string;
    data: string;
    caption?: string;
  }>;
  note?: string;
}

export async function generateImagesAPI(
  params: GenerateImageParams,
): Promise<GenerateImageResponse> {
  const res = await fetch('/api/ai/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as GenerateImageResponse;
}

export interface StartVideoParams {
  prompt: string;
  mode: string;
  model?: string;
  aspectRatio: string;
  duration: string;
  resolution: string;
  referenceImage?: {
    mimeType: string;
    data: string;
  };
}

export async function startVideoJobAPI(params: StartVideoParams): Promise<VideoJobState> {
  const res = await fetch('/api/ai/video', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as VideoJobState;
}

export async function pollVideoJobAPI(operationId: string): Promise<VideoJobState> {
  const res = await fetch(`/api/ai/video/${encodeURIComponent(operationId)}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as VideoJobState;
}

export interface AnalyzeDocumentParams {
  action: 'summarize' | 'qa' | 'explain' | 'questions' | 'learning-material' | 'extract';
  question?: string;
  documentName: string;
  documentMimeType: string;
  extractedText?: string;
  fileBase64?: string;
  model?: string;
  language: 'id' | 'en';
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface AnalyzeDocumentResponse {
  model: string;
  answer: string;
  usedDirectFile: boolean;
  disclaimer: string;
}

export async function analyzeDocumentAPI(
  params: AnalyzeDocumentParams,
): Promise<AnalyzeDocumentResponse> {
  const res = await fetch('/api/ai/document', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as AnalyzeDocumentResponse;
}

export async function synthesizeSpeechAPI(params: {
  text: string;
  voice: string;
  language: string;
  style?: string;
  model?: string;
}): Promise<{ model: string; mimeType: string; audioBase64: string }> {
  const res = await fetch('/api/ai/audio/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as { model: string; mimeType: string; audioBase64: string };
}

export async function transcribeAudioAPI(params: {
  audioBase64: string;
  mimeType: string;
  language: 'id' | 'en';
  model?: string;
}): Promise<{ model: string; text: string }> {
  const res = await fetch('/api/ai/audio/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw await parseErrorResponse(res);
  return (await res.json()) as { model: string; text: string };
}
