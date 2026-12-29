export interface ModelOption {
  id: string;
  label: string;
  description: string;
  requiresPaidKey: boolean;
  isDefault?: boolean;
  capabilities: string[];
}

export interface FreeFirstPolicy {
  mode: 'free-first' | 'paid-approved';
  allowPaidChatModels: boolean;
  allowImageGeneration: boolean;
  allowVideoGeneration: boolean;
  allowServerAudio: boolean;
}

export interface ServerAIConfig {
  configured: boolean;
  provider: string;
  policy: FreeFirstPolicy;
  models: {
    chat: ModelOption[];
    image: ModelOption[];
    video: ModelOption[];
    tts: ModelOption[];
    transcribe: ModelOption[];
  };
  defaults: {
    chat: string;
    image: string;
    video: string;
    tts: string;
    transcribe: string;
  };
  imageCapabilities: {
    aspectRatios: string[];
    nanoBananaAspectRatios: string[];
    imageSizes: string[];
    maxImagesPerRequest: number;
    supportsNegativePromptHint: boolean;
    supportsEditing: boolean;
  };
  videoCapabilities: {
    aspectRatios: string[];
    durations: string[];
    resolutions: string[];
    supportsImageToVideo: boolean;
    asyncPolling: boolean;
  };
  voiceCapabilities: {
    voices: string[];
    languages: Array<{ code: string; label: string }>;
  };
  limits: {
    maxPromptLength: number;
    maxFileBytes: number;
    maxPdfBytes: number;
    maxAudioBytes: number;
    maxDocumentTextChars: number;
  };
}

export const CHAT_MODELS: ModelOption[] = [
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    description: 'Verified free-tier eligible default model for streaming chat, documents, and summaries.',
    requiresPaidKey: false,
    isDefault: true,
    capabilities: ['streaming', 'vision', 'documents'],
  },
  {
    id: 'gemini-helium',
    label: 'Gemini Helium',
    description: 'Free-tier eligible balanced model for everyday chat and learning.',
    requiresPaidKey: false,
    capabilities: ['streaming', 'vision', 'documents', 'thinking'],
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    description: 'High-capability model for complex writing and technical tasks (paid tier).',
    requiresPaidKey: true,
    capabilities: ['streaming', 'vision', 'documents', 'thinking'],
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    description: 'Deep reasoning model for math, STEM, and multi-step analysis (paid tier).',
    requiresPaidKey: true,
    capabilities: ['streaming', 'vision', 'documents', 'thinking'],
  },
];

export const IMAGE_MODELS: ModelOption[] = [
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Gemini 3.1 Flash-Lite Image',
    description: 'Text-to-image generation and editing (billing approval required).',
    requiresPaidKey: true,
    isDefault: true,
    capabilities: ['text-to-image', 'image-to-image', 'edit'],
  },
  {
    id: 'gemini-nano-banana-3',
    label: 'Nano Banana 3',
    description: 'High-fidelity image generation and editing (1K/2K/4K, billing approval required).',
    requiresPaidKey: true,
    capabilities: ['text-to-image', 'image-to-image', 'edit', 'sizes', 'extended-ratios'],
  },
  {
    id: 'gemini-3-pro-image',
    label: 'Gemini 3 Pro Image',
    description: 'Studio-quality image generation with resolution options (billing approval required).',
    requiresPaidKey: true,
    capabilities: ['text-to-image', 'image-to-image', 'edit', 'sizes'],
  },
];

export const VIDEO_MODELS: ModelOption[] = [
  {
    id: 'gemini-omni-1.2-flash',
    label: 'Gemini Omni 1.2 Flash',
    description: 'Video generation and image-to-video animation via v1beta API (billing approval required).',
    requiresPaidKey: true,
    isDefault: true,
    capabilities: ['text-to-video', 'image-to-video', 'async-job'],
  },
];

export const TTS_MODELS: ModelOption[] = [
  {
    id: 'gemini-3.8-flash-lite-tts',
    label: 'Gemini 3.8 Flash-Lite TTS',
    description: 'Server-side speech synthesis (WAV, gated under FREE-FIRST policy).',
    requiresPaidKey: true,
    isDefault: true,
    capabilities: ['single-speaker', 'wav-output', 'style-control'],
  },
  {
    id: 'gemini-3.8-flash-tts',
    label: 'Gemini 3.8 Flash TTS',
    description: 'Server-side expressive & multi-speaker TTS (gated under FREE-FIRST policy).',
    requiresPaidKey: true,
    capabilities: ['single-speaker', 'multi-speaker', 'wav-output', 'style-control'],
  },
];

export const TRANSCRIBE_MODELS: ModelOption[] = [
  {
    id: 'gemini-3.5-transcribe',
    label: 'Gemini 3.5 Transcribe',
    description: 'Server-side audio transcription (gated under FREE-FIRST policy).',
    requiresPaidKey: true,
    isDefault: true,
    capabilities: ['audio-transcription'],
  },
];

export const STANDARD_IMAGE_ASPECT_RATIOS = [
  '1:1',
  '2:3',
  '3:2',
  '3:4',
  '4:3',
  '4:5',
  '5:4',
  '9:16',
  '16:9',
  '21:9',
] as const;

export const NANO_BANANA_EXTRA_RATIOS = ['1:4', '1:8', '4:1', '8:1'] as const;
export const IMAGE_SIZES = ['1K', '2K', '4K'] as const;

export const VIDEO_ASPECT_RATIOS = ['16:9', '9:16'] as const;
export const VIDEO_DURATIONS = ['4s', '6s', '8s', '10s', '12s', '15s'] as const;
export const VIDEO_RESOLUTIONS = ['360p', '720p', '1080p', '4k'] as const;

export const TTS_VOICES = ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'] as const;

export const LIMITS = {
  maxPromptLength: 8_000,
  maxFileBytes: 10 * 1024 * 1024, // 10 MB for images
  maxPdfBytes: 12 * 1024 * 1024, // 12 MB for PDF documents
  maxAudioBytes: 12 * 1024 * 1024, // 12 MB for audio uploads
  maxDocumentTextChars: 120_000,
} as const;

function parseEnvFlag(value: string | undefined): boolean {
  return value?.trim().toLowerCase() === 'true';
}

export function getFreeFirstPolicy(): FreeFirstPolicy {
  const allowPaidChatModels = parseEnvFlag(process.env.EDUZONE_ALLOW_PAID_CHAT);
  const allowImageGeneration = parseEnvFlag(process.env.EDUZONE_ALLOW_PAID_IMAGE);
  const allowVideoGeneration = parseEnvFlag(process.env.EDUZONE_ALLOW_PAID_VIDEO);
  const allowServerAudio = parseEnvFlag(process.env.EDUZONE_ALLOW_SERVER_AUDIO);

  const anyPaidEnabled =
    allowPaidChatModels || allowImageGeneration || allowVideoGeneration || allowServerAudio;

  return {
    mode: anyPaidEnabled ? 'paid-approved' : 'free-first',
    allowPaidChatModels,
    allowImageGeneration,
    allowVideoGeneration,
    allowServerAudio,
  };
}

export function isPaidChatModel(modelId: string | undefined): boolean {
  if (!modelId) return false;
  const found = CHAT_MODELS.find((m) => m.id === modelId);
  return Boolean(found?.requiresPaidKey);
}

function pickValidEnvModel(
  envValue: string | undefined,
  options: ModelOption[],
  fallback: string,
  allowPaid = true,
): string {
  const trimmed = envValue?.trim();
  if (trimmed) {
    const found = options.find((opt) => opt.id === trimmed);
    if (found && (allowPaid || !found.requiresPaidKey)) {
      return found.id;
    }
  }
  return fallback;
}

export function getPublicAIConfig(): ServerAIConfig {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const configured = apiKey.length > 0 && apiKey !== 'MY_GEMINI_API_KEY';
  const policy = getFreeFirstPolicy();

  return {
    configured,
    provider: 'google-gemini',
    policy,
    models: {
      chat: CHAT_MODELS,
      image: IMAGE_MODELS,
      video: VIDEO_MODELS,
      tts: TTS_MODELS,
      transcribe: TRANSCRIBE_MODELS,
    },
    defaults: {
      chat: pickValidEnvModel(
        process.env.GEMINI_CHAT_MODEL,
        CHAT_MODELS,
        'gemini-3.5-flash-lite',
        policy.allowPaidChatModels,
      ),
      image: pickValidEnvModel(
        process.env.GEMINI_IMAGE_MODEL,
        IMAGE_MODELS,
        'gemini-3.1-flash-lite-image',
      ),
      video: pickValidEnvModel(
        process.env.GEMINI_VIDEO_MODEL,
        VIDEO_MODELS,
        'gemini-omni-1.2-flash',
      ),
      tts: pickValidEnvModel(
        process.env.GEMINI_TTS_MODEL,
        TTS_MODELS,
        'gemini-3.8-flash-lite-tts',
      ),
      transcribe: pickValidEnvModel(
        process.env.GEMINI_TRANSCRIBE_MODEL,
        TRANSCRIBE_MODELS,
        'gemini-3.5-transcribe',
      ),
    },
    imageCapabilities: {
      aspectRatios: [...STANDARD_IMAGE_ASPECT_RATIOS],
      nanoBananaAspectRatios: [...STANDARD_IMAGE_ASPECT_RATIOS, ...NANO_BANANA_EXTRA_RATIOS],
      imageSizes: [...IMAGE_SIZES],
      maxImagesPerRequest: 4,
      supportsNegativePromptHint: true,
      supportsEditing: true,
    },
    videoCapabilities: {
      aspectRatios: [...VIDEO_ASPECT_RATIOS],
      durations: [...VIDEO_DURATIONS],
      resolutions: [...VIDEO_RESOLUTIONS],
      supportsImageToVideo: true,
      asyncPolling: true,
    },
    voiceCapabilities: {
      voices: [...TTS_VOICES],
      languages: [
        { code: 'id-ID', label: 'Bahasa Indonesia' },
        { code: 'en-US', label: 'English (US)' },
        { code: 'en-GB', label: 'English (UK)' },
      ],
    },
    limits: { ...LIMITS },
  };
}

export function isAllowedModel(
  modelId: string | undefined,
  options: ModelOption[],
  fallback: string,
): string {
  if (!modelId) return fallback;
  const found = options.find((opt) => opt.id === modelId);
  return found ? found.id : fallback;
}
