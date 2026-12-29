import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  MessageSquarePlus,
  PanelLeft,
  Paperclip,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AIClientError, streamChatCompletion } from '../api';
import { AI_I18N } from '../i18n';
import {
  deriveConversationTitle,
  filterConversations,
  formatBytes,
  formatConversationAsMarkdown,
  parseAndValidateBackup,
  sanitizeDownloadFilename,
  stripDataUrlPrefix,
} from '../logic';
import {
  deleteConversationById,
  exportBackupJson,
  importAllLocalData,
  saveConversation,
  saveCreation,
  triggerTextDownload,
} from '../storage';
import type {
  AIAttachment,
  AISettings,
  ChatMessage,
  Conversation,
  PublicAIConfig,
} from '../types';
import type { Locale } from '../../utils/preferences';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ChatModuleProps {
  locale: Locale;
  config: PublicAIConfig | null;
  settings: AISettings;
  conversations: Conversation[];
  onConversationsChange: (next: Conversation[]) => void;
  onCreationsUpdated: () => Promise<void>;
}

async function readFileAsAttachment(file: File): Promise<AIAttachment> {
  const id = crypto.randomUUID();
  const isImage = file.type.startsWith('image/');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isText =
    file.type.startsWith('text/') ||
    /\.(txt|md|csv|json|ts|tsx|js|py|html|css)$/i.test(file.name);

  if (isText) {
    const text = await file.text();
    return {
      id,
      name: file.name,
      mimeType: file.type || 'text/plain',
      size: file.size,
      kind: 'text',
      data: btoa(unescape(encodeURIComponent(text.slice(0, 60_000)))),
      textContent: text.slice(0, 60_000),
    };
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });

  return {
    id,
    name: file.name,
    mimeType: file.type || (isPdf ? 'application/pdf' : 'application/octet-stream'),
    size: file.size,
    kind: isImage ? 'image' : 'document',
    data: stripDataUrlPrefix(dataUrl),
  };
}

export function ChatModule({
  locale,
  config,
  settings,
  conversations,
  onConversationsChange,
  onCreationsUpdated,
}: ChatModuleProps) {
  const t = AI_I18N[locale].chat;
  const [activeId, setActiveId] = useState<string | null>(conversations[0]?.id ?? null);
  const [searchQuery, setSearchQuery] = useState('');
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<AIAttachment[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(
    () => filterConversations(conversations, searchQuery),
    [conversations, searchQuery],
  );

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId],
  );

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeConv?.messages.length, isStreaming]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const flashNotice = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2200);
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
    setActiveId(null);
    setInput('');
    setAttachments([]);
    setBannerError(null);
    setHistoryOpen(false);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setBannerError(null);
    const maxBytes = config?.limits.maxPdfBytes ?? 12 * 1024 * 1024;
    const loaded: AIAttachment[] = [];
    for (const file of files.slice(0, 4)) {
      if (file.size > maxBytes) {
        setBannerError(`${file.name} exceeds ${formatBytes(maxBytes)}.`);
        continue;
      }
      try {
        loaded.push(await readFileAsAttachment(file));
      } catch (err) {
        setBannerError(err instanceof Error ? err.message : 'Failed to read file.');
      }
    }
    setAttachments((prev) => [...prev, ...loaded].slice(0, 4));
  };

  const upsertConversationState = async (conv: Conversation) => {
    const next = [conv, ...conversations.filter((c) => c.id !== conv.id)].sort(
      (a, b) => b.updatedAt - a.updatedAt,
    );
    onConversationsChange(next);
    try {
      await saveConversation(conv);
    } catch {
      setBannerError(
        locale === 'id'
          ? 'Gagal menyimpan riwayat ke penyimpanan lokal browser.'
          : 'Failed to save conversation to local browser storage.',
      );
    }
  };

  const runStream = async (targetConv: Conversation, messageHistory: ChatMessage[]) => {
    setBannerError(null);
    setIsStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;

    const assistantMsgId = crypto.randomUUID();
    const assistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      model: settings.chatModel,
      createdAt: Date.now(),
    };

    const withPlaceholder: Conversation = {
      ...targetConv,
      updatedAt: Date.now(),
      messages: [...messageHistory, assistantMsg],
    };

    let currentConv = withPlaceholder;
    onConversationsChange(
      [currentConv, ...conversations.filter((c) => c.id !== currentConv.id)].sort(
        (a, b) => b.updatedAt - a.updatedAt,
      ),
    );
    setActiveId(currentConv.id);

    try {
      let accumulated = '';
      const result = await streamChatCompletion({
        messages: messageHistory.map((m) => ({
          role: m.role,
          content: m.content,
          attachments: m.attachments?.map((a) => ({
            name: a.name,
            mimeType: a.mimeType,
            data: a.data,
            kind: a.kind,
            textContent: a.textContent,
          })),
        })),
        model: settings.chatModel,
        systemInstruction: settings.systemInstruction || undefined,
        thinkingLevel: settings.thinkingLevel,
        language: locale,
        signal: controller.signal,
        onDelta: (delta) => {
          accumulated += delta;
          currentConv = {
            ...currentConv,
            updatedAt: Date.now(),
            messages: currentConv.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, content: accumulated } : m,
            ),
          };
          onConversationsChange(
            [currentConv, ...conversations.filter((c) => c.id !== currentConv.id)].sort(
              (a, b) => b.updatedAt - a.updatedAt,
            ),
          );
        },
      });

      currentConv = {
        ...currentConv,
        model: result.model ?? settings.chatModel,
        updatedAt: Date.now(),
        messages: currentConv.messages.map((m) =>
          m.id === assistantMsgId
            ? { ...m, model: result.model ?? settings.chatModel }
            : m,
        ),
      };
      await upsertConversationState(currentConv);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        await upsertConversationState(currentConv);
        return;
      }
      const message =
        err instanceof AIClientError
          ? `${err.message}${err.hint ? ` ${err.hint}` : ''}`
          : err instanceof Error
            ? err.message
            : 'Unexpected chat error.';
      currentConv = {
        ...currentConv,
        updatedAt: Date.now(),
        messages: currentConv.messages.map((m) =>
          m.id === assistantMsgId ? { ...m, error: message } : m,
        ),
      };
      await upsertConversationState(currentConv);
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSend = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? input).trim();
    if (!text && attachments.length === 0) return;
    if (isStreaming) return;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      createdAt: Date.now(),
      attachments: attachments.length > 0 ? [...attachments] : undefined,
    };

    const baseConv: Conversation = activeConv ?? {
      id: crypto.randomUUID(),
      title: deriveConversationTitle(text || attachments[0]?.name || 'New Chat'),
      model: settings.chatModel,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };

    const nextMessages = [...baseConv.messages, userMsg];
    setInput('');
    setAttachments([]);
    await runStream({ ...baseConv, messages: nextMessages }, nextMessages);
  };

  const handleRegenerate = async () => {
    if (!activeConv || isStreaming) return;
    const msgs = [...activeConv.messages];
    if (msgs.length === 0) return;
    if (msgs[msgs.length - 1].role === 'assistant') {
      msgs.pop();
    }
    if (msgs.length === 0) return;
    await runStream({ ...activeConv, messages: msgs }, msgs);
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDeleteConv = async (id: string) => {
    const next = conversations.filter((c) => c.id !== id);
    onConversationsChange(next);
    if (activeId === id) {
      setActiveId(next[0]?.id ?? null);
    }
    await deleteConversationById(id).catch(() => {});
  };

  const handleCommitRename = async (id: string) => {
    const trimmed = editingTitle.trim();
    setEditingId(null);
    if (!trimmed) return;
    const target = conversations.find((c) => c.id === id);
    if (!target) return;
    await upsertConversationState({ ...target, title: trimmed, updatedAt: Date.now() });
  };

  const handleSaveToCreations = async (conv: Conversation) => {
    try {
      await saveCreation({
        id: `conv-${conv.id}`,
        category: 'conversation',
        title: conv.title,
        model: conv.model,
        textContent: formatConversationAsMarkdown(conv),
        metadata: { messageCount: conv.messages.length },
        createdAt: conv.createdAt,
        updatedAt: Date.now(),
      });
      await onCreationsUpdated();
      flashNotice(t.saved);
    } catch {
      setBannerError(locale === 'id' ? 'Gagal menyimpan ke My Creations.' : 'Failed to save to library.');
    }
  };

  const handleExportMarkdown = () => {
    if (!activeConv) return;
    const md = formatConversationAsMarkdown(activeConv);
    triggerTextDownload(
      md,
      `${sanitizeDownloadFilename(activeConv.title)}.md`,
      'text/markdown;charset=utf-8',
    );
  };

  const handleBackupAll = async () => {
    const json = await exportBackupJson();
    triggerTextDownload(
      json,
      `eduzone-ai-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8',
    );
  };

  const handleRestoreFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = parseAndValidateBackup(raw);
      if (!parsed.ok) {
        setBannerError(parsed.error);
        return;
      }
      await importAllLocalData(parsed.payload.conversations, parsed.payload.creations);
      const mergedMap = new Map(conversations.map((c) => [c.id, c]));
      for (const c of parsed.payload.conversations) mergedMap.set(c.id, c);
      onConversationsChange(
        Array.from(mergedMap.values()).sort((a, b) => b.updatedAt - a.updatedAt),
      );
      await onCreationsUpdated();
      flashNotice(`${parsed.payload.conversations.length} chats restored`);
    } catch (err) {
      setBannerError(err instanceof Error ? err.message : 'Failed to restore backup.');
    }
  };

  return (
    <div className="relative flex min-h-[540px] flex-1 overflow-hidden rounded-2xl border border-slate-800/90 bg-[#080f1f] md:h-full md:min-h-0">
      {/* History sidebar (desktop always visible, mobile drawer) */}
      <aside
        className={`${
          historyOpen ? 'translate-x-0' : '-translate-x-full'
        } absolute inset-y-0 left-0 z-20 flex w-72 flex-col border-r border-slate-800 bg-[#0a1224] transition-transform duration-200 lg:static lg:translate-x-0`}
      >
        <div className="flex items-center gap-2 border-b border-slate-800/90 p-3">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>{t.newChat}</span>
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(false)}
            aria-label="Close history"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 text-slate-300 lg:hidden cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchHistory}
              className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-3">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-slate-500">{t.noHistory}</p>
          ) : (
            <ul className="space-y-1">
              {filtered.map((conv) => {
                const isActive = conv.id === activeId;
                return (
                  <li key={conv.id}>
                    {editingId === conv.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleCommitRename(conv.id);
                        }}
                        className="flex items-center gap-1 rounded-xl bg-slate-800/80 p-1.5"
                      >
                        <input
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onBlur={() => void handleCommitRename(conv.id)}
                          className="min-w-0 flex-1 rounded-lg bg-slate-950 px-2 py-1 text-xs text-white focus:outline-none"
                        />
                      </form>
                    ) : (
                      <div
                        className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors ${
                          isActive
                            ? 'bg-blue-600/15 text-white ring-1 ring-blue-500/30'
                            : 'text-slate-300 hover:bg-slate-800/60'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveId(conv.id);
                            setHistoryOpen(false);
                          }}
                          className="min-w-0 flex-1 truncate text-left text-sm cursor-pointer"
                        >
                          {conv.title}
                        </button>
                        <button
                          type="button"
                          title={t.rename}
                          aria-label={t.rename}
                          onClick={() => {
                            setEditingId(conv.id);
                            setEditingTitle(conv.title);
                          }}
                          className="rounded-md p-1 text-slate-500 opacity-0 transition-opacity hover:bg-slate-700 hover:text-white group-hover:opacity-100 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title={t.delete}
                          aria-label={t.delete}
                          onClick={() => void handleDeleteConv(conv.id)}
                          className="rounded-md p-1 text-slate-500 opacity-0 transition-opacity hover:bg-rose-950 hover:text-rose-400 group-hover:opacity-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex items-center gap-2 border-t border-slate-800/90 p-3">
          <button
            type="button"
            onClick={() => void handleBackupAll()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t.backupJson}</span>
          </button>
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t.restoreJson}</span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleRestoreFile(e)}
            className="hidden"
          />
        </div>
      </aside>

      {/* Main chat pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top chat bar */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Open history"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700/80 text-slate-300 lg:hidden cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <span className="truncate text-sm font-semibold text-white">
              {activeConv?.title ?? t.newChat}
            </span>
            <span className="hidden rounded-md bg-slate-800/80 px-2 py-0.5 text-[11px] font-medium text-slate-300 sm:inline">
              {settings.chatModel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {savedToast && (
              <span className="text-xs font-medium text-emerald-400">{savedToast}</span>
            )}
            {activeConv && (
              <>
                <button
                  type="button"
                  onClick={() => void handleSaveToCreations(activeConv)}
                  title={t.saveToCreations}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.saveToCreations}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  title={t.exportMd}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">.md</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Messages scroll area */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          {!activeConv || activeConv.messages.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600/15 text-blue-400 ring-1 ring-violet-500/30">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-5 text-2xl font-semibold tracking-tight text-white">
                {t.emptyTitle}
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-400">
                {t.emptySubtitle}
              </p>

              <div className="mt-7 grid w-full gap-3 sm:grid-cols-2">
                {t.prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleSend(prompt)}
                    className="rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-left text-sm leading-snug text-slate-200 transition-colors hover:border-blue-500/50 hover:bg-slate-800/80 cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {activeConv.messages.map((msg, idx) => {
                const isLast = idx === activeConv.messages.length - 1;
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[92%] rounded-2xl px-4 py-3 ${
                        isUser
                          ? 'bg-blue-600 text-white'
                          : 'w-full border border-slate-800 bg-slate-900/75 text-slate-100'
                      }`}
                    >
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950/40 px-2.5 py-1 text-xs text-slate-200"
                            >
                              {att.kind === 'image' ? (
                                <ImageIcon className="h-3.5 w-3.5" />
                              ) : (
                                <FileText className="h-3.5 w-3.5" />
                              )}
                              <span className="max-w-[160px] truncate">{att.name}</span>
                            </span>
                          ))}
                        </div>
                      )}

                      {isUser ? (
                        <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">
                          {msg.content}
                        </p>
                      ) : msg.error ? (
                        <div className="rounded-xl border border-rose-800/60 bg-rose-950/40 p-3 text-sm text-rose-200">
                          {msg.error}
                        </div>
                      ) : msg.content ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : isStreaming && isLast ? (
                        <span className="text-sm text-slate-400">Thinking…</span>
                      ) : null}
                    </div>

                    {!isUser && !isStreaming && (msg.content || msg.error) && (
                      <div className="mt-1.5 flex items-center gap-2 px-1">
                        {msg.content && (
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedId === msg.id ? t.copied : t.copy}</span>
                          </button>
                        )}
                        {isLast && (
                          <button
                            type="button"
                            onClick={() => void handleRegenerate()}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span>{t.regenerate}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-slate-800/90 bg-[#0a1224] p-3 sm:p-4">
          <div className="mx-auto max-w-3xl">
            {bannerError && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-rose-800/60 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                <span>{bannerError}</span>
                <button
                  type="button"
                  onClick={() => setBannerError(null)}
                  className="text-rose-300 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {attachments.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-2">
                {attachments.map((att) => (
                  <span
                    key={att.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200"
                  >
                    {att.kind === 'image' ? (
                      <ImageIcon className="h-3.5 w-3.5 text-blue-400" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-violet-400" />
                    )}
                    <span className="max-w-[160px] truncate">{att.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                      }
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-end gap-2 rounded-2xl border border-slate-700/90 bg-slate-900/90 p-2 focus-within:border-blue-500">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={t.attachFile}
                aria-label={t.attachFile}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <Paperclip className="h-4 w-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,application/pdf,.txt,.md,.csv,.json,.ts,.js,.py"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />

              <textarea
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={t.placeholder}
                className="max-h-40 min-h-[40px] flex-1 resize-none bg-transparent py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-rose-500 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span className="hidden sm:inline">{t.stop}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!input.trim() && attachments.length === 0}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">{t.send}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
