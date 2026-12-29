export type AIModuleId =
  | 'chat'
  | 'image'
  | 'video'
  | 'document'
  | 'voice'
  | 'creations';

export interface AIModelOption {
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

export interface PublicAIConfig {
  configured: boolean;
  provider: string;
  policy: FreeFirstPolicy;
  models: {
    chat: AIModelOption[];
    image: AIModelOption[];
    video: AIModelOption[];
    tts: AIModelOption[];
    transcribe: AIModelOption[];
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

export interface AIAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'document' | 'text';
  data: string; // base64 without prefix
  textContent?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  model?: string;
  attachments?: AIAttachment[];
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  model: string;
  messages: ChatMessage[];
}

export type CreationCategory =
  | 'conversation'
  | 'image'
  | 'video'
  | 'document'
  | 'audio';

export interface CreationItem {
  id: string;
  category: CreationCategory;
  title: string;
  prompt?: string;
  model?: string;
  mimeType?: string;
  /** Data URL for compact local assets (images, small audio). Avoid storing large video blobs here. */
  dataUrl?: string;
  /** Text payload for documents, transcripts, or exported summaries. */
  textContent?: string;
  metadata?: Record<string, string | number | boolean | undefined>;
  createdAt: number;
  updatedAt: number;
}

export interface AISettings {
  chatModel: string;
  imageModel: string;
  videoModel: string;
  ttsModel: string;
  transcribeModel: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  systemInstruction: string;
  defaultVoice: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';
  voiceLanguage: 'id-ID' | 'en-US' | 'en-GB';
}

export interface EduZoneBackupPayload {
  app: 'eduzone-ai';
  version: 1;
  exportedAt: string;
  conversations: Conversation[];
  creations: CreationItem[];
}

export interface VideoJobState {
  operationId: string;
  model: string;
  status: 'queued' | 'processing' | 'completed' | 'failed' | 'timeout';
  stage: string;
  createdAt: number;
  updatedAt: number;
  elapsedSeconds: number;
  mimeType?: string;
  sizeBytes?: number;
  downloadUrl?: string;
  error?: string;
  hint?: string;
}

export interface APIErrorPayload {
  code?: string;
  error: string;
  hint?: string;
}
