import { useRef, useState, type ChangeEvent } from 'react';
import {
  BookOpen,
  BookmarkPlus,
  Check,
  Download,
  FileText,
  HelpCircle,
  Layers,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import mammoth from 'mammoth';
import { AIClientError, analyzeDocumentAPI } from '../api';
import { AI_I18N } from '../i18n';
import { formatBytes, sanitizeDownloadFilename, stripDataUrlPrefix } from '../logic';
import { saveCreation, triggerTextDownload } from '../storage';
import type { AISettings, PublicAIConfig } from '../types';
import type { Locale } from '../../utils/preferences';
import { MarkdownRenderer } from './MarkdownRenderer';

interface DocumentAIModuleProps {
  locale: Locale;
  config: PublicAIConfig | null;
  settings: AISettings;
  onCreationsUpdated: () => Promise<void>;
}

interface LoadedDocument {
  name: string;
  mimeType: string;
  size: number;
  extractedText?: string;
  fileBase64?: string;
}

interface DocExchange {
  id: string;
  label: string;
  answer: string;
  model: string;
  disclaimer: string;
  saved?: boolean;
}

export function DocumentAIModule({
  locale,
  config,
  settings,
  onCreationsUpdated,
}: DocumentAIModuleProps) {
  const t = AI_I18N[locale].document;
  const [doc, setDoc] = useState<LoadedDocument | null>(null);
  const [question, setQuestion] = useState('');
  const [exchanges, setExchanges] = useState<DocExchange[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setExchanges([]);
    const maxBytes = config?.limits.maxPdfBytes ?? 12 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`File exceeds ${formatBytes(maxBytes)}.`);
      return;
    }

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const extracted = await mammoth.extractRawText({ arrayBuffer });
        setDoc({
          name: file.name,
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          size: file.size,
          extractedText: extracted.value.trim(),
        });
      } else if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('Failed to read PDF.'));
          reader.readAsDataURL(file);
        });
        setDoc({
          name: file.name,
          mimeType: 'application/pdf',
          size: file.size,
          fileBase64: stripDataUrlPrefix(dataUrl),
        });
      } else {
        const text = await file.text();
        setDoc({
          name: file.name,
          mimeType: file.type || 'text/plain',
          size: file.size,
          extractedText: text.trim(),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract document text.');
    }
  };

  const runAction = async (
    action: 'summarize' | 'qa' | 'explain' | 'questions' | 'learning-material' | 'extract',
    label: string,
    overrideQuestion?: string,
  ) => {
    if (!doc || isLoading) return;
    setIsLoading(true);
    setError(null);

    try {
      const history = exchanges.slice(-6).flatMap((ex) => [
        { role: 'user' as const, content: ex.label },
        { role: 'assistant' as const, content: ex.answer },
      ]);

      const res = await analyzeDocumentAPI({
        action,
        question: overrideQuestion ?? (action === 'qa' ? question.trim() : undefined),
        documentName: doc.name,
        documentMimeType: doc.mimeType,
        extractedText: doc.extractedText,
        fileBase64: doc.fileBase64,
        model: settings.chatModel,
        language: locale,
        history,
      });

      setExchanges((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          label,
          answer: res.answer,
          model: res.model,
          disclaimer: res.disclaimer,
        },
      ]);
      if (action === 'qa') setQuestion('');
    } catch (err) {
      if (err instanceof AIClientError) {
        setError(`${err.message}${err.hint ? ` ${err.hint}` : ''}`);
      } else {
        setError(err instanceof Error ? err.message : 'Document analysis failed.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async (ex: DocExchange) => {
    if (!doc) return;
    try {
      await saveCreation({
        id: `doc-${ex.id}`,
        category: 'document',
        title: `${doc.name} — ${ex.label}`.slice(0, 80),
        prompt: ex.label,
        model: ex.model,
        textContent: ex.answer,
        metadata: { documentName: doc.name, sizeBytes: doc.size },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      setExchanges((prev) =>
        prev.map((item) => (item.id === ex.id ? { ...item, saved: true } : item)),
      );
      await onCreationsUpdated();
    } catch {
      setError(locale === 'id' ? 'Gagal menyimpan hasil analisis.' : 'Failed to save analysis.');
    }
  };

  const handleExportAll = () => {
    if (!doc || exchanges.length === 0) return;
    const content = [
      `# ${doc.name}`,
      '',
      ...exchanges.map((ex) => `## ${ex.label}\n\n${ex.answer}\n\n_${ex.disclaimer}_`),
    ].join('\n\n---\n\n');
    triggerTextDownload(
      content,
      `${sanitizeDownloadFilename(doc.name)}-analysis.md`,
      'text/markdown;charset=utf-8',
    );
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{t.title}</h2>
            <p className="mt-1 text-xs text-slate-400">{t.subtitle}</p>
          </div>
          {doc && (
            <button
              type="button"
              onClick={() => {
                setDoc(null);
                setExchanges([]);
                setError(null);
              }}
              className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              {t.clearDoc}
            </button>
          )}
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-blue-900/60 bg-blue-950/30 p-3 text-xs text-blue-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
          <span>{t.privacyNotice}</span>
        </div>

        {!doc ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-700/80 bg-slate-900/40 p-10 text-center transition-colors hover:border-blue-500/70 hover:bg-slate-900/80 cursor-pointer"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/15 text-blue-400">
              <Upload className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-white">{t.uploadTitle}</p>
            <p className="mt-1 max-w-md text-xs text-slate-400">{t.uploadHint}</p>
          </button>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/15 text-violet-400">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{doc.name}</p>
                  <p className="text-xs text-slate-400">
                    {formatBytes(doc.size)}
                    {doc.extractedText ? ` · ${doc.extractedText.length.toLocaleString()} chars` : ' · PDF direct input'}
                  </p>
                </div>
              </div>
              {exchanges.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportAll}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t.exportResult}</span>
                </button>
              )}
            </div>

            {doc.extractedText && (
              <details className="rounded-xl border border-slate-800 bg-slate-950/60">
                <summary className="cursor-pointer px-4 py-2.5 text-xs font-medium text-slate-300">
                  {t.extractedPreview}
                </summary>
                <pre className="max-h-56 overflow-auto border-t border-slate-800 p-4 text-xs leading-relaxed text-slate-400 whitespace-pre-wrap">
                  {doc.extractedText.slice(0, 6000)}
                </pre>
              </details>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAction('summarize', t.actions.summarize)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{t.actions.summarize}</span>
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAction('explain', t.actions.explain)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{t.actions.explain}</span>
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAction('questions', t.actions.questions)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{t.actions.questions}</span>
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAction('learning-material', t.actions.learningMaterial)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{t.actions.learningMaterial}</span>
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => void runAction('extract', t.actions.extract)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{t.actions.extract}</span>
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (question.trim()) void runAction('qa', question.trim(), question.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t.questionPlaceholder}
                className="h-11 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading || !question.trim()}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white hover:bg-violet-500 disabled:opacity-45 cursor-pointer"
              >
                {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                <span className="hidden sm:inline">{t.ask}</span>
              </button>
            </form>
            <p className="text-xs text-slate-500">{t.sourceNote}</p>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md,.csv,application/pdf,text/plain"
          onChange={(e) => void handleUpload(e)}
          className="hidden"
        />
      </section>

      {error && (
        <div className="rounded-xl border border-rose-800/70 bg-rose-950/40 p-3.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      {exchanges.length > 0 && (
        <div className="space-y-4">
          {exchanges.map((ex) => (
            <article
              key={ex.id}
              className="rounded-2xl border border-slate-800 bg-[#080f1f] p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h3 className="text-sm font-semibold text-blue-300">{ex.label}</h3>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">{ex.model}</span>
                  <button
                    type="button"
                    disabled={ex.saved}
                    onClick={() => void handleSave(ex)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:border-emerald-700 disabled:text-emerald-300 cursor-pointer"
                  >
                    {ex.saved ? <Check className="h-3 w-3" /> : <BookmarkPlus className="h-3 w-3" />}
                    <span>{ex.saved ? 'Saved' : t.saveResult}</span>
                  </button>
                </div>
              </div>
              <MarkdownRenderer content={ex.answer} />
              <p className="mt-4 border-t border-slate-800/80 pt-2.5 text-[11px] text-slate-500">
                {ex.disclaimer}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
