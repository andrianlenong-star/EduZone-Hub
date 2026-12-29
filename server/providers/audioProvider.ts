import { TRANSCRIBE_MODELS, TTS_MODELS, isAllowedModel } from '../config.ts';
import { getAudioAiClient } from '../geminiClient.ts';
import { normalizeAudioMime } from '../validation.ts';
import type {
  AudioProvider,
  TTSRequest,
  TTSResult,
  TranscribeRequest,
  TranscribeResult,
} from './types.ts';

export class GeminiAudioProvider implements AudioProvider {
  readonly id = 'google-gemini-audio';

  async synthesize(req: TTSRequest): Promise<TTSResult> {
    const audioAi = getAudioAiClient();
    const defaultModel = process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-lite-tts';
    const model = isAllowedModel(
      req.model,
      TTS_MODELS,
      isAllowedModel(defaultModel, TTS_MODELS, 'gemini-3.8-flash-lite-tts'),
    );

    const textBlock: Record<string, unknown> = {
      type: 'text',
      text: req.text,
    };

    if (req.style?.trim()) {
      textBlock.annotations = [
        {
          type: 'speech_metadata',
          style: req.style.trim(),
        },
      ];
    }

    const interaction = await audioAi.interactions.create({
      model,
      input: [textBlock] as never,
      response_format: { type: 'audio' } as never,
      generation_config: {
        speech_config: [
          {
            language: req.language,
            voice: req.voice,
          },
        ],
      } as never,
      store: false,
    });

    const audio = (
      interaction as { output_audio?: { data?: string; mime_type?: string } | null }
    ).output_audio;

    if (!audio?.data) {
      const err = new Error(
        'The speech synthesis model did not return audio data.',
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 502;
      err.code = 'NO_AUDIO_OUTPUT';
      throw err;
    }

    return {
      model,
      mimeType: audio.mime_type || 'audio/wav',
      audioBase64: audio.data,
    };
  }

  async transcribe(req: TranscribeRequest): Promise<TranscribeResult> {
    const audioAi = getAudioAiClient();
    const defaultModel =
      process.env.GEMINI_TRANSCRIBE_MODEL?.trim() || 'gemini-3.5-transcribe';
    const model = isAllowedModel(
      req.model,
      TRANSCRIBE_MODELS,
      isAllowedModel(defaultModel, TRANSCRIBE_MODELS, 'gemini-3.5-transcribe'),
    );

    const mimeType = normalizeAudioMime(req.mimeType);
    const instruction =
      req.language === 'en'
        ? 'Transcribe this audio accurately in English (or preserve the spoken language verbatim). Return only the transcript.'
        : 'Transkripsikan audio ini secara akurat dalam bahasa yang diucapkan (utamakan Bahasa Indonesia bila sesuai). Kembalikan hasil transkripsi saja.';

    const interaction = await audioAi.interactions.create({
      model,
      input: [
        {
          type: 'audio',
          data: req.audioBase64,
          mime_type: mimeType,
        },
        {
          type: 'text',
          text: instruction,
        },
      ] as never,
      store: false,
    });

    const text = (interaction as { output_text?: string }).output_text?.trim() ?? '';
    return {
      model,
      text,
    };
  }
}
