export interface AttachmentInput {
  name: string;
  mimeType: string;
  data: string;
  kind: 'image' | 'document' | 'text';
  textContent?: string;
}

export interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
  attachments?: AttachmentInput[];
}

export interface ChatStreamRequest {
  messages: ChatTurnInput[];
  model?: string;
  systemInstruction?: string;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  language: 'id' | 'en';
  signal?: AbortSignal;
}

export interface ChatProvider {
  readonly id: string;
  streamChat(
    req: ChatStreamRequest,
    onDelta: (text: string) => void,
  ): Promise<{ model: string; fullText: string }>;
}

export interface ImageGenRequest {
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

export interface GeneratedImageItem {
  id: string;
  mimeType: string;
  data: string; // base64
  caption?: string;
}

export interface ImageGenResult {
  model: string;
  images: GeneratedImageItem[];
  note?: string;
}

export interface ImageProvider {
  readonly id: string;
  generateImages(req: ImageGenRequest): Promise<ImageGenResult>;
}

export interface VideoGenRequest {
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

export type VideoJobStatus =
  | 'queued'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'timeout';

export interface VideoJobPublicState {
  operationId: string;
  model: string;
  status: VideoJobStatus;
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

export interface VideoProvider {
  readonly id: string;
  startVideoJob(req: VideoGenRequest): VideoJobPublicState;
  getJobStatus(operationId: string): VideoJobPublicState | null;
  getJobBinary(
    operationId: string,
  ): { buffer: Buffer; mimeType: string; filename: string } | null;
}

export interface DocumentAnalysisRequest {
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

export interface DocumentAnalysisResult {
  model: string;
  answer: string;
  usedDirectFile: boolean;
  disclaimer: string;
}

export interface DocumentProvider {
  readonly id: string;
  analyze(req: DocumentAnalysisRequest): Promise<DocumentAnalysisResult>;
}

export interface TTSRequest {
  text: string;
  voice: string;
  language: string;
  style?: string;
  model?: string;
}

export interface TTSResult {
  model: string;
  mimeType: string;
  audioBase64: string;
}

export interface TranscribeRequest {
  audioBase64: string;
  mimeType: string;
  language: 'id' | 'en';
  model?: string;
}

export interface TranscribeResult {
  model: string;
  text: string;
}

export interface AudioProvider {
  readonly id: string;
  synthesize(req: TTSRequest): Promise<TTSResult>;
  transcribe(req: TranscribeRequest): Promise<TranscribeResult>;
}
