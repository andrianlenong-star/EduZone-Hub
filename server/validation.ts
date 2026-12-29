import { z } from 'zod';
import {
  LIMITS,
  NANO_BANANA_EXTRA_RATIOS,
  STANDARD_IMAGE_ASPECT_RATIOS,
  VIDEO_ASPECT_RATIOS,
  VIDEO_DURATIONS,
  VIDEO_RESOLUTIONS,
} from './config.ts';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
]);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mpeg',
  'audio/mp3',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
]);

export const attachmentSchema = z.object({
  name: z.string().min(1).max(200),
  mimeType: z.string().min(1).max(100),
  data: z.string().min(1), // base64 string (without data: prefix)
  kind: z.enum(['image', 'document', 'text']),
  textContent: z.string().max(LIMITS.maxDocumentTextChars).optional(),
});

export const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(LIMITS.maxDocumentTextChars),
  attachments: z.array(attachmentSchema).max(6).optional(),
});

export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(60),
  model: z.string().max(80).optional(),
  systemInstruction: z.string().max(4_000).optional(),
  thinkingLevel: z.enum(['minimal', 'low', 'medium', 'high']).optional(),
  language: z.enum(['id', 'en']).default('id'),
});

const allImageRatios = [...STANDARD_IMAGE_ASPECT_RATIOS, ...NANO_BANANA_EXTRA_RATIOS] as [
  string,
  ...string[],
];

export const imageRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(LIMITS.maxPromptLength),
  negativePrompt: z.string().trim().max(1_000).optional(),
  mode: z.string().max(60).default('text-to-image'),
  style: z.string().max(80).optional(),
  model: z.string().max(80).optional(),
  aspectRatio: z.enum(allImageRatios).default('1:1'),
  imageSize: z.enum(['1K', '2K', '4K']).optional(),
  count: z.number().int().min(1).max(4).default(1),
  referenceImage: z
    .object({
      mimeType: z.string().max(100),
      data: z.string().min(1),
    })
    .optional(),
});

export const videoRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(LIMITS.maxPromptLength),
  mode: z.string().max(60).default('text-to-video'),
  model: z.string().max(80).optional(),
  aspectRatio: z.enum([...VIDEO_ASPECT_RATIOS] as [string, ...string[]]).default('16:9'),
  duration: z.enum([...VIDEO_DURATIONS] as [string, ...string[]]).default('8s'),
  resolution: z.enum([...VIDEO_RESOLUTIONS] as [string, ...string[]]).default('720p'),
  referenceImage: z
    .object({
      mimeType: z.string().max(100),
      data: z.string().min(1),
    })
    .optional(),
});

export const documentRequestSchema = z.object({
  action: z
    .enum([
      'summarize',
      'qa',
      'explain',
      'questions',
      'learning-material',
      'extract',
    ])
    .default('qa'),
  question: z.string().trim().max(LIMITS.maxPromptLength).optional(),
  documentName: z.string().min(1).max(200),
  documentMimeType: z.string().min(1).max(100),
  extractedText: z.string().max(LIMITS.maxDocumentTextChars).optional(),
  fileBase64: z.string().optional(),
  model: z.string().max(80).optional(),
  language: z.enum(['id', 'en']).default('id'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(16_000),
      }),
    )
    .max(20)
    .optional(),
});

export const ttsRequestSchema = z.object({
  text: z.string().trim().min(1).max(4_000),
  voice: z.enum(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']).default('Kore'),
  language: z.enum(['id-ID', 'en-US', 'en-GB']).default('id-ID'),
  style: z.string().max(240).optional(),
  model: z.string().max(80).optional(),
});

export const transcribeRequestSchema = z.object({
  audioBase64: z.string().min(1),
  mimeType: z.string().min(1).max(100),
  language: z.enum(['id', 'en']).default('id'),
  model: z.string().max(80).optional(),
});

export function estimateBase64Bytes(base64: string): number {
  const cleaned = base64.replace(/\s+/g, '');
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

export function stripDataUrlPrefix(input: string): string {
  const idx = input.indexOf(';base64,');
  if (idx !== -1 && input.startsWith('data:')) {
    return input.slice(idx + 8);
  }
  return input;
}

export function validateImageUpload(mimeType: string, base64: string): string | null {
  if (!ALLOWED_IMAGE_MIMES.has(mimeType.toLowerCase())) {
    return `Unsupported image format: ${mimeType}. Allowed: PNG, JPEG, WEBP, GIF.`;
  }
  const bytes = estimateBase64Bytes(base64);
  if (bytes > LIMITS.maxFileBytes) {
    return `Image exceeds the maximum allowed size (${Math.round(LIMITS.maxFileBytes / (1024 * 1024))} MB).`;
  }
  return null;
}

export function validateDocumentUpload(mimeType: string, base64: string): string | null {
  if (!ALLOWED_DOC_MIMES.has(mimeType.toLowerCase())) {
    return `Unsupported document MIME type: ${mimeType}.`;
  }
  const bytes = estimateBase64Bytes(base64);
  if (bytes > LIMITS.maxPdfBytes) {
    return `Document exceeds the maximum allowed size (${Math.round(LIMITS.maxPdfBytes / (1024 * 1024))} MB).`;
  }
  return null;
}

export function normalizeAudioMime(mimeType: string): string {
  const lower = mimeType.toLowerCase().split(';')[0].trim();
  if (lower === 'audio/mp3') return 'audio/mpeg';
  if (lower === 'audio/x-wav' || lower === 'audio/wave') return 'audio/wav';
  if (lower === 'audio/m4a') return 'audio/mp4';
  return lower;
}

export function validateAudioUpload(mimeType: string, base64: string): string | null {
  const clean = mimeType.toLowerCase().split(';')[0].trim();
  if (!ALLOWED_AUDIO_MIMES.has(clean)) {
    return `Unsupported audio format: ${mimeType}.`;
  }
  const bytes = estimateBase64Bytes(base64);
  if (bytes > LIMITS.maxAudioBytes) {
    return `Audio exceeds the maximum allowed size (${Math.round(LIMITS.maxAudioBytes / (1024 * 1024))} MB).`;
  }
  return null;
}

// Lightweight best-effort in-memory request guard (not auth-grade rate limiting)
interface WindowBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, WindowBucket>();
const MAX_BUCKETS = 2_000;

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  if (buckets.size > MAX_BUCKETS) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= maxRequests) {
    return false;
  }
  current.count += 1;
  return true;
}
