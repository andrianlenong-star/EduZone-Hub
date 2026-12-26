import {
  Clock,
  Globe,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type { AppItem } from '../types/app';
import { ALL_CATEGORY, formatRelativeTimeId } from '../utils/hub';
import { getCategoryDisplayLabel, TRANSLATIONS } from '../utils/i18n';
import type { Locale, ThemeMode } from '../utils/preferences';
import { AppCard } from './AppCard';
import { AppIcon, getCategoryIconStyle } from './AppIcon';

export interface RecentAppView {
  app: AppItem;
  openedAt: number;
}

interface HomeViewProps {
  allApps: AppItem[];
  filteredApps: AppItem[];
  recentApps: RecentAppView[];
  categories: string[];
  searchQuery: string;
  selectedCategory: string;
  theme: ThemeMode;
  locale: Locale;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onSearchChange: (value: string) => void;
  onCategoryChange: (category: string) => void;
  onOpenApp: (app: AppItem) => void;
  onDeleteCustomApp: (app: AppItem) => void;
  onClearRecents: () => void;
  onOpenAddModal: () => void;
  onResetFilters: () => void;
}

export function HomeView({
  allApps,
  filteredApps,
  recentApps,
  categories,
  searchQuery,
  selectedCategory,
  theme,
  locale,
  onToggleTheme,
  onToggleLocale,
  onSearchChange,
  onCategoryChange,
  onOpenApp,
  onDeleteCustomApp,
  onClearRecents,
  onOpenAddModal,
  onResetFilters,
}: HomeViewProps) {
  const t = TRANSLATIONS[locale];
  const isFiltering =
    searchQuery.trim().length > 0 || selectedCategory !== ALL_CATEGORY;
  const activeCategoryLabel =
    selectedCategory !== ALL_CATEGORY
      ? getCategoryDisplayLabel(selectedCategory, locale)
      : '';

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 transition-colors duration-150 dark:bg-[#0B1120] dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6 lg:px-8">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              onResetFilters();
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <img
              src="/assets/aistudio/Hitam___Kuning_Retro_Berani_Toko_Kopi_Facebook_Shop_Cover_Square_20261112_192236_0000_e42e6993.png"
              alt="Logo EduZone Hub"
              className="h-9 w-9 shrink-0 aspect-square rounded-xl object-cover ring-1 ring-slate-200/80 dark:ring-slate-700/80"
            />
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              EduZone Hub
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onToggleLocale}
              aria-label={t.switchLanguageAria}
              title={t.switchLanguageAria}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale === 'id' ? 'ID' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t.switchToLight : t.switchToDark}
              title={theme === 'dark' ? t.switchToLight : t.switchToDark}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-900 dark:text-amber-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-sky-700 px-3.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:bg-sky-600 dark:hover:bg-sky-500 dark:focus-visible:ring-offset-slate-950 sm:px-4 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{t.addApp}</span>
              <span className="sm:hidden">{t.addAppShort}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10 lg:px-8">
        {/* Ringkasan & Pencarian */}
        <section aria-labelledby="hub-heading" className="mb-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div>
              <h1
                id="hub-heading"
                className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl text-balance"
              >
                {t.heading}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 sm:text-[15px]">
                {t.subtitle}
              </p>
            </div>

            <div className="relative w-full shrink-0 md:w-80 lg:w-96">
              <label htmlFor="hub-search" className="sr-only">
                {t.searchLabel}
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="hub-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500 dark:focus:ring-sky-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={t.clearSearchLabel}
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <nav
              aria-label={t.categoryFilterLabel}
              className="flex flex-wrap items-center gap-1.5"
            >
              {categories.map((category) => {
                const isActive = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onCategoryChange(category)}
                    className={`h-9 rounded-lg px-3.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-sky-600 dark:text-white'
                        : 'border border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                    }`}
                  >
                    {getCategoryDisplayLabel(category, locale)}
                  </button>
                );
              })}
            </nav>

            <p className="text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-400">
              {t.showingCount(filteredApps.length, allApps.length)}
            </p>
          </div>
        </section>

        {/* Terakhir Dibuka */}
        {recentApps.length > 0 && !isFiltering && (
          <section
            aria-labelledby="recent-heading"
            className="mb-9"
            data-testid="recent-apps-section"
          >
            <div className="mb-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Clock
                  className="h-4 w-4 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                <h2
                  id="recent-heading"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  {t.recentHeading}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClearRecents}
                className="text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 focus-visible:outline-none focus-visible:underline dark:text-slate-400 dark:hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.clearHistory}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {recentApps.map(({ app, openedAt }) => {
                const timeLabel = formatRelativeTimeId(openedAt, locale);
                const categoryLabel = getCategoryDisplayLabel(app.category, locale);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => onOpenApp(app)}
                    aria-label={t.resumeAppLabel(app.name)}
                    className="flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-3.5 py-3 text-left transition-all duration-150 hover:border-slate-300 hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/80 cursor-pointer"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${getCategoryIconStyle(
                        app.category,
                      )}`}
                    >
                      <AppIcon icon={app.icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {app.name}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        {timeLabel ? `${categoryLabel} · ${timeLabel}` : categoryLabel}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Daftar Aplikasi */}
        <section aria-labelledby="catalog-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="catalog-heading"
              className="text-sm font-semibold text-slate-800 dark:text-slate-200"
            >
              {isFiltering ? t.filteredHeading : t.catalogHeading}
            </h2>
          </div>

          {filteredApps.length > 0 ? (
            <div
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
              data-testid="apps-grid"
            >
              {filteredApps.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  locale={locale}
                  onOpen={onOpenApp}
                  onDelete={app.isCustom ? onDeleteCustomApp : undefined}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
              <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.emptyTitle}
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600 dark:text-slate-400">
                {t.emptyBody(searchQuery.trim(), activeCategoryLabel)}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 dark:bg-sky-600 dark:hover:bg-sky-500 cursor-pointer"
                >
                  {t.showAllApps}
                </button>
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {t.addNewApp}
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
