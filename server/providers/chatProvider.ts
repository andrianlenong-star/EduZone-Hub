import { CHAT_MODELS, getFreeFirstPolicy, isAllowedModel } from '../config.ts';
import { getAiClient } from '../geminiClient.ts';
import type {
  AttachmentInput,
  ChatProvider,
  ChatStreamRequest,
  ChatTurnInput,
} from './types.ts';

function defaultSystemInstruction(language: 'id' | 'en'): string {
  if (language === 'en') {
    return [
      'You are EduZone AI, a helpful, accurate, and thoughtful learning and creative assistant inside EduZone Hub.',
      'Respond clearly using well-structured Markdown (headings, bullet lists, tables, fenced code blocks with language tags, and LaTeX math with $...$ or $$...$$ when appropriate).',
      'Be honest about uncertainty, avoid fabricating citations or facts, and adapt your explanation level to the user.',
    ].join('\n');
  }
  return [
    'Anda adalah EduZone AI, asisten pembelajaran dan kreasi yang cerdas, akurat, dan ramah di dalam EduZone Hub.',
    'Jawab secara jelas menggunakan Markdown terstruktur (judul, daftar, tabel, blok kode dengan tag bahasa, dan rumus matematika LaTeX $...$ atau $$...$$ bila relevan).',
    'Jujur jika ada ketidakpastian, jangan mengarang fakta atau sumber, dan sesuaikan tingkat penjelasan dengan kebutuhan pengguna.',
  ].join('\n');
}

function appendAttachmentsToBlocks(
  blocks: Array<Record<string, unknown>>,
  attachments: AttachmentInput[] | undefined,
): void {
  if (!attachments || attachments.length === 0) return;

  for (const att of attachments) {
    if (att.kind === 'image') {
      blocks.push({
        type: 'image',
        mime_type: att.mimeType,
        data: att.data,
      });
    } else if (att.kind === 'document' && att.mimeType === 'application/pdf') {
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: att.data,
      });
    } else if (att.textContent?.trim()) {
      blocks.push({
        type: 'text',
        text: `[Attached file: ${att.name}]\n${att.textContent.trim()}\n[End attached file: ${att.name}]`,
      });
    }
  }
}

function buildInputPayload(messages: ChatTurnInput[]): Array<Record<string, unknown>> {
  const blocks: Array<Record<string, unknown>> = [];

  if (messages.length === 1) {
    const only = messages[0];
    appendAttachmentsToBlocks(blocks, only.attachments);
    blocks.push({
      type: 'text',
      text: only.content || 'Please analyze the attached file.',
    });
    return blocks;
  }

  // Stateless multi-turn transcript + full multimodal attachments on the latest user turn
  const prior = messages.slice(0, -1).slice(-24);
  const latest = messages[messages.length - 1];

  const transcriptLines: string[] = [];
  for (const turn of prior) {
    const label = turn.role === 'user' ? 'User' : 'Assistant';
    const attNames = turn.attachments?.length
      ? ` [Attachments: ${turn.attachments.map((a) => a.name).join(', ')}]`
      : '';
    transcriptLines.push(`${label}${attNames}: ${turn.content}`);
  }

  if (transcriptLines.length > 0) {
    blocks.push({
      type: 'text',
      text: `Conversation history:\n${transcriptLines.join('\n\n')}\n\nRespond to the latest user message below.`,
    });
  }

  appendAttachmentsToBlocks(blocks, latest.attachments);
  blocks.push({
    type: 'text',
    text: latest.content || 'Please analyze the attached file.',
  });

  return blocks;
}

export class GeminiChatProvider implements ChatProvider {
  readonly id = 'google-gemini-chat';

  async streamChat(
    req: ChatStreamRequest,
    onDelta: (text: string) => void,
  ): Promise<{ model: string; fullText: string }> {
    const ai = getAiClient();
    const policy = getFreeFirstPolicy();
    const eligibleModels = policy.allowPaidChatModels
      ? CHAT_MODELS
      : CHAT_MODELS.filter((m) => !m.requiresPaidKey);
    const defaultModel = process.env.GEMINI_CHAT_MODEL?.trim() || 'gemini-3.5-flash-lite';
    const model = isAllowedModel(
      req.model,
      eligibleModels,
      isAllowedModel(defaultModel, eligibleModels, 'gemini-3.5-flash-lite'),
    );

    const systemInstruction = req.systemInstruction?.trim()
      ? req.systemInstruction.trim()
      : defaultSystemInstruction(req.language);

    const inputBlocks = buildInputPayload(req.messages);

    const params: Record<string, unknown> = {
      model,
      system_instruction: systemInstruction,
      input: inputBlocks,
      stream: true,
      store: false,
    };

    if (req.thinkingLevel && model !== 'gemini-3.5-flash-lite') {
      params.generation_config = {
        thinking_level: req.thinkingLevel,
      };
    }

    const stream = await ai.interactions.create(
      params as never,
      {
        signal: req.signal,
        timeout: 120_000,
      },
    );

    let fullText = '';
    for await (const event of stream as unknown as AsyncIterable<{
      event_type?: string;
      delta?: { type?: string; text?: string };
    }>) {
      if (req.signal?.aborted) break;
      if (
        event.event_type === 'step.delta' &&
        event.delta?.type === 'text' &&
        typeof event.delta.text === 'string' &&
        event.delta.text.length > 0
      ) {
        fullText += event.delta.text;
        onDelta(event.delta.text);
      }
    }

    return { model, fullText };
  }
}
