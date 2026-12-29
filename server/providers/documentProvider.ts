import { CHAT_MODELS, getFreeFirstPolicy, isAllowedModel } from '../config.ts';
import { getAiClient } from '../geminiClient.ts';
import type {
  DocumentAnalysisRequest,
  DocumentAnalysisResult,
  DocumentProvider,
} from './types.ts';

function buildActionPrompt(req: DocumentAnalysisRequest): string {
  const isEn = req.language === 'en';
  switch (req.action) {
    case 'extract':
      return isEn
        ? 'Extract and cleanly organize the key text content from this document. Preserve headings, lists, and tables where present.'
        : 'Ekstrak dan susun ulang isi teks utama dari dokumen ini secara rapi. Pertahankan judul, daftar, dan tabel jika ada.';
    case 'summarize':
      return isEn
        ? 'Provide a clear, structured summary of this document: Executive Overview, Key Points, Important Terms/Definitions, and Main Takeaways.'
        : 'Buat ringkasan terstruktur dari dokumen ini: Gambaran Umum, Poin-Poin Utama, Istilah/Definisi Penting, dan Kesimpulan.';
    case 'explain':
      return req.question?.trim()
        ? isEn
          ? `Explain the following difficult concepts from the document in simple, accessible language with examples: ${req.question.trim()}`
          : `Jelaskan konsep sulit berikut berdasarkan dokumen dengan bahasa yang mudah dipahami beserta contohnya: ${req.question.trim()}`
        : isEn
          ? 'Identify the most complex or technical concepts in this document and explain each one simply with relatable analogies.'
          : 'Identifikasi konsep-konsep paling sulit atau teknis di dalam dokumen ini lalu jelaskan satu per satu dengan bahasa sederhana dan analogi yang mudah dipahami.';
    case 'questions':
      return isEn
        ? 'Generate a balanced set of practice questions from this document: 5 multiple-choice questions (with answer key & brief explanation) and 3 short-answer reflection questions.'
        : 'Buat latihan soal berdasarkan dokumen ini: 5 soal pilihan ganda (lengkap dengan kunci jawaban dan pembahasan singkat) serta 3 soal esai pemahaman.';
    case 'learning-material':
      return isEn
        ? 'Transform this document into structured learning material suitable for students: Learning Objectives, Core Lesson Sections, Worked Examples, Quick Review Checklist, and Flashcard-style Key Terms.'
        : 'Ubah isi dokumen ini menjadi materi pembelajaran terstruktur bagi siswa: Tujuan Pembelajaran, Ringkasan Materi per Bagian, Contoh Penerapan, Daftar Cek Pemahaman, dan Kartu Istilah Penting.';
    case 'qa':
    default:
      return req.question?.trim()
        ? req.question.trim()
        : isEn
          ? 'Summarize what this document is about and suggest 3 helpful follow-up questions I can ask.'
          : 'Jelaskan secara singkat isi dokumen ini dan sarankan 3 pertanyaan lanjutan yang bermanfaat.';
  }
}

function buildSystemInstruction(language: 'id' | 'en', docName: string): string {
  if (language === 'en') {
    return [
      `You are EduZone AI Document Assistant analyzing the document "${docName}".`,
      'Ground your answer strictly in the provided document first.',
      'Whenever you include information NOT explicitly stated in the document, clearly label the two sources using Markdown sections or inline markers:',
      '- **From Document:** for facts, quotes, or details directly supported by the document.',
      '- **General AI Knowledge:** for extra context, explanations, analogies, or background beyond the document.',
      'If a question cannot be answered from the document, explicitly state that it is not found in the document before optionally providing general knowledge.',
      'Use clean Markdown (headings, bullet lists, tables, and LaTeX math where appropriate).',
    ].join('\n');
  }
  return [
    `Anda adalah Asisten Dokumen EduZone AI yang menganalisis dokumen "${docName}".`,
    'Dasarkan jawaban Anda terutama pada isi dokumen yang diberikan.',
    'Setiap kali Anda menyertakan informasi yang TIDAK tertulis langsung di dokumen, pisahkan secara jelas menggunakan label berikut:',
    '- **Berdasarkan Dokumen:** untuk fakta, kutipan, atau poin yang langsung berasal dari isi dokumen.',
    '- **Pengetahuan Umum AI:** untuk penjelasan tambahan, analogi, atau konteks di luar dokumen.',
    'Jika pertanyaan tidak terjawab dari isi dokumen, katakan secara jujur bahwa informasi tersebut tidak ditemukan di dalam dokumen sebelum memberikan konteks tambahan bila relevan.',
    'Gunakan format Markdown yang rapi (judul, daftar, tabel, dan rumus LaTeX jika diperlukan).',
  ].join('\n');
}

export class GeminiDocumentProvider implements DocumentProvider {
  readonly id = 'google-gemini-document';

  async analyze(req: DocumentAnalysisRequest): Promise<DocumentAnalysisResult> {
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

    const contentBlocks: Array<Record<string, unknown>> = [];
    let usedDirectFile = false;

    if (req.fileBase64 && req.documentMimeType === 'application/pdf') {
      contentBlocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: req.fileBase64,
      });
      usedDirectFile = true;
    } else if (req.extractedText?.trim()) {
      contentBlocks.push({
        type: 'text',
        text: `=== DOCUMENT: ${req.documentName} ===\n${req.extractedText.trim()}\n=== END DOCUMENT ===`,
      });
    } else {
      const err = new Error(
        'No readable document content was provided. Upload a valid PDF, DOCX, or TXT file.',
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 400;
      err.code = 'EMPTY_DOCUMENT';
      throw err;
    }

    if (req.history && req.history.length > 0) {
      const transcript = req.history
        .slice(-12)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n\n');
      contentBlocks.push({
        type: 'text',
        text: `Previous conversation context:\n${transcript}`,
      });
    }

    contentBlocks.push({
      type: 'text',
      text: buildActionPrompt(req),
    });

    const interaction = await ai.interactions.create({
      model,
      system_instruction: buildSystemInstruction(req.language, req.documentName),
      input: contentBlocks as never,
      store: false,
    });

    const answer = (interaction as { output_text?: string }).output_text?.trim() ?? '';
    if (!answer) {
      const err = new Error(
        'The AI model returned an empty response for this document.',
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 502;
      err.code = 'EMPTY_DOCUMENT_RESPONSE';
      throw err;
    }

    return {
      model,
      answer,
      usedDirectFile,
      disclaimer:
        req.language === 'en'
          ? 'Document-derived facts and general AI knowledge are explicitly separated where applicable. Always verify critical academic or legal details.'
          : 'Fakta dari dokumen dan pengetahuan umum AI dipisahkan secara jelas bila relevan. Selalu periksa kembali informasi akademik atau penting.',
    };
  }
}
