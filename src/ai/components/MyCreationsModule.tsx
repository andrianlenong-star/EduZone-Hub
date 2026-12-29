import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Download,
  FileText,
  Film,
  HardDrive,
  Image as ImageIcon,
  MessageSquare,
  Pencil,
  Search,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { AI_I18N } from '../i18n';
import {
  filterCreations,
  parseAndValidateBackup,
  sanitizeDownloadFilename,
} from '../logic';
import {
  clearAllLocalData,
  deleteCreationById,
  exportBackupJson,
  importAllLocalData,
  saveCreation,
  triggerDataUrlDownload,
  triggerTextDownload,
} from '../storage';
import type { CreationCategory, CreationItem } from '../types';
import type { Locale } from '../../utils/preferences';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MyCreationsModuleProps {
  locale: Locale;
  creations: CreationItem[];
  onRefresh: () => Promise<void>;
}

const CATEGORY_ICON: Record<CreationCategory, typeof MessageSquare> = {
  conversation: MessageSquare,
  image: ImageIcon,
  video: Film,
  document: FileText,
  audio: Volume2,
};

export function MyCreationsModule({
  locale,
  creations,
  onRefresh,
}: MyCreationsModuleProps) {
  const t = AI_I18N[locale].creations;
  const [category, setCategory] = useState<CreationCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [previewItem, setPreviewItem] = useState<CreationItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(
    () => filterCreations(creations, query, category),
    [creations, query, category],
  );

  const tabs: Array<{ id: CreationCategory | 'all'; label: string }> = [
    { id: 'all', label: t.all },
    { id: 'conversation', label: t.conversation },
    { id: 'image', label: t.image },
    { id: 'video', label: t.video },
    { id: 'document', label: t.document },
    { id: 'audio', label: t.audio },
  ];

  const handleExportBackup = async () => {
    try {
      const json = await exportBackupJson();
      triggerTextDownload(
        json,
        `eduzone-ai-backup-${new Date().toISOString().slice(0, 10)}.json`,
        'application/json;charset=utf-8',
      );
      setNotice('Backup exported.');
    } catch {
      setError('Failed to export backup.');
    }
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      const raw = await file.text();
      const parsed = parseAndValidateBackup(raw);
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      await importAllLocalData(parsed.payload.conversations, parsed.payload.creations);
      await onRefresh();
      setNotice(
        `Imported ${parsed.payload.conversations.length} conversations and ${parsed.payload.creations.length} creations.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    }
  };

  const handleDelete = async (id: string) => {
    await deleteCreationById(id).catch(() => {});
    if (previewItem?.id === id) setPreviewItem(null);
    await onRefresh();
  };

  const handleRenameCommit = async (item: CreationItem) => {
    const nextTitle = editingTitle.trim();
    setEditingId(null);
    if (!nextTitle) return;
    await saveCreation({ ...item, title: nextTitle, updatedAt: Date.now() }).catch(() => {});
    await onRefresh();
  };

  const handleDownload = (item: CreationItem) => {
    const base = sanitizeDownloadFilename(item.title);
    if (item.dataUrl) {
      const ext =
        item.category === 'audio'
          ? 'wav'
          : item.category === 'video'
            ? item.mimeType?.includes('mp4')
              ? 'mp4'
              : 'webm'
            : item.mimeType?.includes('svg')
              ? 'svg'
              : 'png';
      triggerDataUrlDownload(item.dataUrl, `${base}.${ext}`);
      return;
    }
    if (item.textContent) {
      triggerTextDownload(item.textContent, `${base}.md`, 'text/markdown;charset=utf-8');
      return;
    }
    triggerTextDownload(
      JSON.stringify(item, null, 2),
      `${base}.json`,
      'application/json;charset=utf-8',
    );
  };

  const handleClearAll = async () => {
    try {
      await clearAllLocalData();
      setConfirmClearOpen(false);
      setPreviewItem(null);
      await onRefresh();
      setNotice('All local data cleared.');
    } catch {
      setError('Failed to clear local IndexedDB storage.');
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{t.title}</h2>
            <p className="mt-1 text-xs text-slate-400">{t.subtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportBackup()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t.exportBackup}</span>
            </button>
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{t.importBackup}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-900/60 bg-rose-950/40 px-3 text-xs font-medium text-rose-200 hover:bg-rose-900/50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t.clearAll}</span>
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportBackup(e)}
              className="hidden"
            />
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-700/80 bg-slate-900/60 p-3 text-xs text-slate-300">
          <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
          <span>{t.localDisclosure}</span>
        </div>

        {notice && (
          <div className="mt-3 rounded-xl border border-emerald-800/60 bg-emerald-950/40 px-3.5 py-2 text-xs text-emerald-200">
            {notice}
          </div>
        )}
        {error && (
          <div className="mt-3 rounded-xl border border-rose-800/60 bg-rose-950/40 px-3.5 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  category === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-[#080f1f] p-8 text-center">
          <h3 className="text-base font-semibold text-white">{t.emptyTitle}</h3>
          <p className="mt-1.5 max-w-sm text-xs text-slate-400">{t.emptyBody}</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const Icon = CATEGORY_ICON[item.category];
            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0a1224]"
              >
                {item.category === 'image' && item.dataUrl ? (
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="block aspect-video w-full overflow-hidden bg-slate-950 cursor-pointer"
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="flex aspect-video w-full items-center justify-center bg-slate-950/70 text-slate-400 hover:text-blue-400 cursor-pointer"
                  >
                    <Icon className="h-9 w-9" />
                  </button>
                )}

                <div className="flex flex-1 flex-col p-4">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-blue-400">
                    {item.category}
                  </span>

                  {editingId === item.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleRenameCommit(item);
                      }}
                      className="mt-1"
                    >
                      <input
                        autoFocus
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onBlur={() => void handleRenameCommit(item)}
                        className="w-full rounded-lg border border-blue-500 bg-slate-950 px-2 py-1 text-sm text-white focus:outline-none"
                      />
                    </form>
                  ) : (
                    <h3 className="mt-1 line-clamp-2 text-sm font-semibold text-white">
                      {item.title}
                    </h3>
                  )}

                  <p className="mt-1 text-[11px] text-slate-500">
                    {new Date(item.updatedAt).toLocaleString(locale === 'id' ? 'id-ID' : 'en-US')}
                  </p>

                  <div className="mt-auto flex items-center gap-1.5 pt-4">
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      title={t.download}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{t.download}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(item.id);
                        setEditingTitle(item.title);
                      }}
                      title={t.rename}
                      aria-label={t.rename}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.id)}
                      title={t.delete}
                      aria-label={t.delete}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-700 hover:bg-rose-950 hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Preview dialog */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-800 bg-[#0a1224] p-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <span className="text-xs font-medium uppercase tracking-wider text-blue-400">
                  {previewItem.category}
                </span>
                <h3 className="mt-1 text-lg font-semibold text-white">{previewItem.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label={t.close}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4">
              {previewItem.category === 'image' && previewItem.dataUrl && (
                <img
                  src={previewItem.dataUrl}
                  alt={previewItem.title}
                  className="mx-auto max-h-[60vh] rounded-xl bg-slate-950 object-contain"
                />
              )}
              {previewItem.category === 'video' && previewItem.dataUrl && (
                <video
                  controls
                  src={previewItem.dataUrl}
                  className="mx-auto max-h-[60vh] w-full rounded-xl bg-black"
                />
              )}
              {previewItem.category === 'audio' && previewItem.dataUrl && (
                <audio controls src={previewItem.dataUrl} className="w-full" />
              )}
              {previewItem.textContent && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                  <MarkdownRenderer content={previewItem.textContent} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirm clear all dialog */}
      {confirmClearOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0a1224] p-6">
            <h3 className="text-base font-semibold text-white">{t.clearAll}</h3>
            <p className="mt-2 text-sm text-slate-300">{t.confirmClear}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleClearAll()}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
              >
                {t.clearAll}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
