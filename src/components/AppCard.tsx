import { ArrowUpRight, Trash2 } from 'lucide-react';
import type { AppItem } from '../types/app';
import { extractHostname } from '../utils/hub';
import {
  getAppDescriptionDisplay,
  getCategoryDisplayLabel,
  TRANSLATIONS,
} from '../utils/i18n';
import type { Locale } from '../utils/preferences';
import { AppIcon, getCategoryIconStyle } from './AppIcon';

interface AppCardProps {
  app: AppItem;
  locale: Locale;
  onOpen: (app: AppItem) => void;
  onDelete?: (app: AppItem) => void;
}

export function AppCard({ app, locale, onOpen, onDelete }: AppCardProps) {
  const t = TRANSLATIONS[locale];
  const host = extractHostname(app.url);
  const categoryLabel = getCategoryDisplayLabel(app.category, locale);
  const description = getAppDescriptionDisplay(app, locale);

  return (
    <article className="group flex h-full flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 transition-all duration-150 ease-out hover:border-slate-300 hover:shadow-[0_6px_24px_-12px_rgba(15,23,42,0.12)] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.65)]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${getCategoryIconStyle(
              app.category,
            )}`}
          >
            <AppIcon icon={app.icon} className="h-5 w-5" />
          </div>

          {app.isCustom && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(app)}
              aria-label={t.deleteAppLabel(app.name)}
              title={t.deleteAppTitle}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-slate-500 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{categoryLabel}</span>
            {app.isCustom && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-700 dark:text-sky-400">{t.customTag}</span>
              </>
            )}
          </div>

          <h3 className="mt-1 text-[17px] font-semibold leading-snug tracking-tight text-slate-900 dark:text-slate-100">
            {app.name}
          </h3>

          {description ? (
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {description}
            </p>
          ) : (
            <p
              title={host}
              className="mt-1.5 truncate text-sm leading-relaxed text-slate-400 dark:text-slate-500"
            >
              {host}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800/80">
        <button
          type="button"
          onClick={() => onOpen(app)}
          aria-label={t.openAppLabel(app.name)}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:bg-sky-600 dark:hover:bg-sky-500 dark:focus-visible:ring-offset-slate-900 whitespace-nowrap cursor-pointer"
        >
          <span>{t.openButton}</span>
        </button>

        {!app.isInternal && (
          <a
            href={app.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t.openNewTabLabel(app.name)}
            title={t.openNewTabTitle}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
