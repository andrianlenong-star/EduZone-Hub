import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  FileText,
  Film,
  FolderHeart,
  Globe,
  Image as ImageIcon,
  Menu,
  MessageSquare,
  Mic,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { fetchAIConfig } from '../api';
import { AI_I18N } from '../i18n';
import {
  listConversations,
  listCreations,
  loadAISettings,
  saveAISettings,
} from '../storage';
import type {
  AIModuleId,
  AISettings,
  Conversation,
  CreationItem,
  PublicAIConfig,
} from '../types';
import type { Locale } from '../../utils/preferences';
import { ChatModule } from './ChatModule';
import { DocumentAIModule } from './DocumentAIModule';
import { ImageStudioModule } from './ImageStudioModule';
import { MyCreationsModule } from './MyCreationsModule';
import { SettingsModal } from './SettingsModal';
import { VideoStudioModule } from './VideoStudioModule';
import { VoiceAIModule } from './VoiceAIModule';

interface EduZoneAIAppProps {
  locale: Locale;
  onToggleLocale: () => void;
  onBackToHub: () => void;
}

const NAV_ITEMS: Array<{ id: AIModuleId; icon: typeof MessageSquare }> = [
  { id: 'chat', icon: MessageSquare },
  { id: 'image', icon: ImageIcon },
  { id: 'video', icon: Film },
  { id: 'document', icon: FileText },
  { id: 'voice', icon: Mic },
  { id: 'creations', icon: FolderHeart },
];

export function EduZoneAIApp({
  locale,
  onToggleLocale,
  onBackToHub,
}: EduZoneAIAppProps) {
  const t = AI_I18N[locale];
  const [activeModule, setActiveModule] = useState<AIModuleId>('chat');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [config, setConfig] = useState<PublicAIConfig | null>(null);
  const [settings, setSettings] = useState<AISettings>(() => loadAISettings());
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [creations, setCreations] = useState<CreationItem[]>([]);

  const refreshCreations = useCallback(async () => {
    try {
      const items = await listCreations();
      setCreations(items);
    } catch {
      // IndexedDB unavailable or blocked
    }
  }, []);

  useEffect(() => {
    document.title = 'EduZone AI — One Platform. Unlimited Possibilities.';
  }, []);

  useEffect(() => {
    let active = true;
    fetchAIConfig()
      .then((cfg) => {
        if (!active) return;
        setConfig(cfg);
        if (!cfg.policy.allowPaidChatModels) {
          setSettings((prev) => {
            const isPaidSelected = cfg.models.chat.some(
              (m) => m.id === prev.chatModel && m.requiresPaidKey,
            );
            if (!isPaidSelected) return prev;
            const safeNext = { ...prev, chatModel: cfg.defaults.chat };
            saveAISettings(safeNext);
            return safeNext;
          });
        }
      })
      .catch(() => {
        if (!active) return;
        setConfig(null);
      });

    listConversations()
      .then((rows) => {
        if (active) setConversations(rows);
      })
      .catch(() => {});

    void refreshCreations();

    return () => {
      active = false;
    };
  }, [refreshCreations]);

  const handleSettingsChange = (next: AISettings) => {
    setSettings(next);
    saveAISettings(next);
  };

  return (
    <div className="min-h-screen bg-[#060b18] text-slate-100 md:h-screen md:overflow-hidden">
      <div className="flex min-h-screen md:h-full">
        {/* Desktop sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-800/90 bg-[#080e1e] md:flex">
          <div className="border-b border-slate-800/90 px-4 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-white">
                  {t.brandName}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  EduZone Hub Suite
                </div>
              </div>
            </div>
          </div>

          <nav aria-label="EduZone AI modules" className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map(({ id, icon: Icon }) => {
              const active = activeModule === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveModule(id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-600/15 text-white ring-1 ring-blue-500/35'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-blue-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{t.modules[id].label}</span>
                  {id === 'creations' && creations.length > 0 && (
                    <span className="ml-auto tabular-nums text-[11px] text-slate-400">
                      {creations.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-1.5 border-t border-slate-800/90 p-3">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white cursor-pointer"
            >
              <Settings className="h-4 w-4 text-slate-400" />
              <span>{t.settings}</span>
            </button>

            <button
              type="button"
              onClick={onToggleLocale}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-white cursor-pointer"
            >
              <Globe className="h-4 w-4 text-slate-400" />
              <span>{locale === 'id' ? 'Bahasa Indonesia' : 'English'}</span>
            </button>

            <button
              type="button"
              onClick={onBackToHub}
              className="flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="truncate">{t.backToHub}</span>
            </button>
          </div>
        </aside>

        {/* Mobile slide-over nav */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-40 flex bg-slate-950/75 backdrop-blur-sm md:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMobileNavOpen(false);
            }}
          >
            <div className="flex h-full w-72 flex-col border-r border-slate-800 bg-[#080e1e]">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
                <span className="text-sm font-bold text-white">{t.brandName}</span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="flex-1 space-y-1 p-3">
                {NAV_ITEMS.map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveModule(id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium cursor-pointer ${
                      activeModule === id
                        ? 'bg-blue-600/15 text-white ring-1 ring-blue-500/35'
                        : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t.modules[id].label}</span>
                  </button>
                ))}
              </nav>
              <div className="space-y-1.5 border-t border-slate-800 p-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setSettingsOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  <Settings className="h-4 w-4" />
                  <span>{t.settings}</span>
                </button>
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>{t.backToHub}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Right workspace */}
        <div className="flex min-w-0 flex-1 flex-col md:h-full md:overflow-hidden">
          {/* Mobile top header */}
          <header className="flex h-14 items-center justify-between gap-2 border-b border-slate-800/90 bg-[#080e1e] px-3 md:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-800 text-slate-200 cursor-pointer"
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="truncate text-sm font-semibold text-white">
                {t.modules[activeModule].label}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleLocale}
                className="h-8 rounded-lg border border-slate-800 bg-slate-900 px-2 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {locale.toUpperCase()}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label={t.settings}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 cursor-pointer"
              >
                <Settings className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onBackToHub}
                aria-label={t.backToHub}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Desktop header strip */}
          <header className="hidden shrink-0 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#080e1e]/80 px-6 py-3 md:flex">
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-white">
                {t.modules[activeModule].label}
              </h1>
              <p className="truncate text-xs text-slate-400">
                {t.tagline}
                {config?.policy.mode === 'free-first' ? ' · FREE-FIRST' : ''} · {t.localNotice}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-700/90 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{t.settings}</span>
            </button>
          </header>

          <main
            className={`min-h-0 flex-1 p-3 pb-20 sm:p-4 md:pb-4 ${
              activeModule === 'chat'
                ? 'flex flex-col md:overflow-hidden'
                : 'md:overflow-y-auto'
            }`}
          >
            {config && !config.configured && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-700/60 bg-amber-950/35 px-4 py-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <strong className="font-semibold">{t.missingKeyTitle}:</strong>{' '}
                  {t.missingKeyBody}
                </div>
              </div>
            )}

            {activeModule === 'chat' && (
              <ChatModule
                locale={locale}
                config={config}
                settings={settings}
                conversations={conversations}
                onConversationsChange={setConversations}
                onCreationsUpdated={refreshCreations}
              />
            )}

            {activeModule === 'image' && (
              <ImageStudioModule
                locale={locale}
                config={config}
                settings={settings}
                onCreationsUpdated={refreshCreations}
              />
            )}

            {activeModule === 'video' && (
              <VideoStudioModule
                locale={locale}
                config={config}
                settings={settings}
                onCreationsUpdated={refreshCreations}
              />
            )}

            {activeModule === 'document' && (
              <DocumentAIModule
                locale={locale}
                config={config}
                settings={settings}
                onCreationsUpdated={refreshCreations}
              />
            )}

            {activeModule === 'voice' && (
              <VoiceAIModule
                locale={locale}
                config={config}
                settings={settings}
                onCreationsUpdated={refreshCreations}
              />
            )}

            {activeModule === 'creations' && (
              <MyCreationsModule
                locale={locale}
                creations={creations}
                onRefresh={refreshCreations}
              />
            )}
          </main>

          {/* Mobile bottom module nav */}
          <nav
            aria-label="Mobile modules"
            className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-slate-800 bg-[#080e1e]/95 backdrop-blur md:hidden"
          >
            {NAV_ITEMS.map(({ id, icon: Icon }) => {
              const active = activeModule === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveModule(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium cursor-pointer ${
                    active ? 'text-blue-400' : 'text-slate-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{t.modules[id].shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <SettingsModal
        open={settingsOpen}
        locale={locale}
        config={config}
        settings={settings}
        onChange={handleSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
