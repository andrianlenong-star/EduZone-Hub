import { GeminiAudioProvider } from './audioProvider.ts';
import { GeminiChatProvider } from './chatProvider.ts';
import { GeminiDocumentProvider } from './documentProvider.ts';
import { GeminiImageProvider } from './imageProvider.ts';
import { GeminiVideoProvider } from './videoProvider.ts';
import type {
  AudioProvider,
  ChatProvider,
  DocumentProvider,
  ImageProvider,
  VideoProvider,
} from './types.ts';

export interface ProviderRegistry {
  chat: ChatProvider;
  image: ImageProvider;
  video: VideoProvider;
  audio: AudioProvider;
  document: DocumentProvider;
}

export const providers: ProviderRegistry = {
  chat: new GeminiChatProvider(),
  image: new GeminiImageProvider(),
  video: new GeminiVideoProvider(),
  audio: new GeminiAudioProvider(),
  document: new GeminiDocumentProvider(),
};
