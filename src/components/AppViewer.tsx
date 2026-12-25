import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ExternalLink,
  Globe,
  HelpCircle,
  Loader2,
  Moon,
  RotateCw,
  Sun,
  X,
} from 'lucide-react';
import { IFRAME_ALLOW_POLICY } from '../config/apps';
import type { AppItem } from '../types/app';
import { extractHostname, sanitizeExternalUrl } from '../utils/hub';
import { TRANSLATIONS } from '../utils/i18n';
import type { Locale, ThemeMode } from '../utils/preferences';
import { AppIcon } from './AppIcon';

const LOAD_TIMEOUT_MS = 7000;

interface AppViewerProps {
  app: AppItem;
  allApps: AppItem[];
  theme: ThemeMode;
  locale: Locale;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onBack: () => void;
  onSelectApp: (app: AppItem) => void;
}

export function AppViewer({
  app,
  allApps,
  theme,
  locale,
  onToggleTheme,
  onToggleLocale,
  onBack,
  onSelectApp,
}: AppViewerProps) {
  const t = TRANSLATIONS[locale];
  const [reloadCount, setReloadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [showHelpBanner, setShowHelpBanner] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  const safeUrl = sanitizeExternalUrl(app.url);
  const hostname = extractHostname(app.url);

  useEffect(() => {
    setIsLoading(true);
    setTimedOut(false);
    setShowHelpBanner(false);
  }, [app.id, reloadCount]);

  useEffect(() => {
    if (!isLoading || !safeUrl) return;
    const timer = window.setTimeout(() => {
      setTimedOut(true);
      setShowHelpBanner(true);
    }, LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [isLoading, safeUrl, app.id, reloadCount]);

  useEffect(() => {
    document.title = `${app.name} — EduZone Hub`;
    return () => {
      document.title = TRANSLATIONS[locale].documentTitle;
    };
  }, [app.name, locale]);

  const handleReload = () => {
    setReloadCount((prev) => prev + 1);
  };

  const handleIframeLoad = () => {
    setIsLoading(false);
    setTimedOut(false);
  };

  const handleIframeError = () => {
    setIsLoading(false);
    setTimedOut(true);
    setShowHelpBanner(true);
  };

  return (
    <div className="flex h-dvh flex-col bg-slate-100 dark:bg-[#0B1120]">
      {/* Top Bar tipis */}
      <header className="z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-2.5 sm:gap-4 sm:px-4 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white sm:px-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden md:inline">{t.backHome}</span>
            <span className="md:hidden">{t.backHomeShort}</span>
          </button>

          <span
            className="hidden h-5 w-px bg-slate-200 dark:bg-slate-800 sm:block"
            aria-hidden="true"
          />

          {/* Pemilih cepat aplikasi lain */}
          <div className="relative flex min-w-0 items-center">
            <span className="pointer-events-none hidden h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 sm:mr-2 sm:flex">
              <AppIcon icon={app.icon} className="h-4 w-4" />
            </span>
            <label htmlFor="quick-app-switcher" className="sr-only">
              {t.quickSwitchLabel}
            </label>
            <select
              id="quick-app-switcher"
              value={app.id}
              onChange={(e) => {
                const target = allApps.find((item) => item.id === e.target.value);
                if (target) onSelectApp(target);
              }}
              className="h-9 max-w-[130px] appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-2.5 pr-7 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-300 focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:focus:border-sky-500 dark:focus:bg-slate-900 sm:max-w-[230px] cursor-pointer"
            >
              {allApps.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 h-4 w-4 text-slate-500 dark:text-slate-400"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onToggleLocale}
            aria-label={t.switchLanguageAria}
            title={t.switchLanguageAria}
            className="hidden h-9 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex whitespace-nowrap cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{locale === 'id' ? 'ID' : 'EN'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
            title={theme === 'dark' ? t.switchToLight : t.switchToDark}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={handleReload}
            aria-label={t.reloadLabel}
            title={t.reload}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <RotateCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden lg:inline">{t.reload}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHelpBanner((prev) => !prev)}
            aria-expanded={showHelpBanner}
            aria-label={t.helpLabel}
            title={t.helpTitleAttr}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 cursor-pointer ${
              showHelpBanner
                ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-sky-700 px-3 text-sm font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:bg-sky-600 dark:hover:bg-sky-500 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.openNewTabShort}</span>
              <span className="sr-only sm:hidden">{t.openNewTabShort}</span>
            </a>
          )}
        </div>
      </header>

      {/* Banner bantuan jika situs menolak iframe atau lambat dimuat */}
      {showHelpBanner && safeUrl && (
        <div
          role="status"
          className="z-10 flex flex-col gap-3 border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900/80 dark:bg-amber-950/70 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                {timedOut
                  ? t.helpTimedOutTitle(app.name)
                  : t.helpDefaultTitle(app.name)}
              </p>
              <p className="mt-0.5 text-xs text-amber-900/80 dark:text-amber-200/80 sm:text-sm">
                {t.helpDescription}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 pl-6 sm:pl-0">
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-amber-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-amber-950 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 whitespace-nowrap sm:text-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              {t.openNewTabShort}
            </a>
            <button
              type="button"
              onClick={handleReload}
              className="inline-flex h-9 items-center rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200 dark:hover:bg-amber-900 whitespace-nowrap sm:text-sm cursor-pointer"
            >
              {t.tryAgain}
            </button>
            <button
              type="button"
              onClick={() => setShowHelpBanner(false)}
              aria-label={t.dismissHelp}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/70 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Area Iframe Layar Penuh */}
      <main className="relative min-h-0 flex-1 bg-white dark:bg-slate-950">
        {!safeUrl ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <AlertCircle className="h-10 w-10 text-rose-500" aria-hidden="true" />
            <h1 className="mt-4 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t.invalidUrlTitle}
            </h1>
            <p className="mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
              {t.invalidUrlBody}
            </p>
            <button
              type="button"
              onClick={onBack}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer"
            >
              {t.backHome}
            </button>
          </div>
        ) : (
          <>
            {isLoading && (
              <div
                aria-live="polite"
                className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#F6F7F9]/95 px-6 text-center backdrop-blur-[2px] dark:bg-[#0B1120]/95"
              >
                <div className="pointer-events-auto flex max-w-sm flex-col items-center">
                  <Loader2
                    className="h-7 w-7 animate-spin text-sky-700 dark:text-sky-400"
                    aria-hidden="true"
                  />
                  <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {t.loadingApp(app.name)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {hostname}
                  </p>
                  {timedOut && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.openNewTabShort}
                    </a>
                  )}
                </div>
              </div>
            )}

            <iframe
              key={`${app.id}-${reloadCount}`}
              src={safeUrl}
              title={app.name}
              allow={IFRAME_ALLOW_POLICY}
              onLoad={handleIframeLoad}
              onError={handleIframeError}
              className="h-full w-full border-0 bg-white"
            />
          </>
        )}
      </main>
    </div>
  );
}
