import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_APPS } from './config/apps';
import { AddAppModal } from './components/AddAppModal';
import { AppViewer } from './components/AppViewer';
import { HomeView, type RecentAppView } from './components/HomeView';
import { EduZoneAIApp } from './ai/components/EduZoneAIApp';
import type { AppItem, NewAppDraft } from './types/app';
import {
  ALL_CATEGORY,
  buildAppHash,
  filterApps,
  getCategories,
  MAX_RECENT_APPS,
  parseInitialAppRoute,
  recordRecentApp,
  slugifyAppId,
} from './utils/hub';
import { TRANSLATIONS } from './utils/i18n';
import {
  applyLocaleToDocument,
  applyThemeToDocument,
  loadLocale,
  loadTheme,
  saveLocale,
  saveTheme,
  type Locale,
  type ThemeMode,
} from './utils/preferences';
import {
  loadCustomApps,
  loadRecentEntries,
  saveCustomApps,
  saveRecentEntries,
  type RecentEntry,
} from './utils/storage';

export default function App() {
  const [customApps, setCustomApps] = useState<AppItem[]>(() => loadCustomApps());
  const [recentEntries, setRecentEntries] = useState<RecentEntry[]>(() =>
    loadRecentEntries(),
  );
  const [activeAppId, setActiveAppId] = useState<string | null>(() =>
    typeof window !== 'undefined'
      ? parseInitialAppRoute(window.location.pathname, window.location.hash)
      : null,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(ALL_CATEGORY);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [locale, setLocale] = useState<Locale>(() => loadLocale());

  const allApps = useMemo(
    () => [...DEFAULT_APPS, ...customApps],
    [customApps],
  );

  const categories = useMemo(() => getCategories(allApps), [allApps]);

  const filteredApps = useMemo(
    () => filterApps(allApps, searchQuery, selectedCategory),
    [allApps, searchQuery, selectedCategory],
  );

  const recentApps = useMemo<RecentAppView[]>(() => {
    const appMap = new Map(allApps.map((app) => [app.id, app]));
    const list: RecentAppView[] = [];
    for (const entry of recentEntries) {
      const app = appMap.get(entry.id);
      if (app) {
        list.push({ app, openedAt: entry.openedAt });
      }
    }
    return list;
  }, [allApps, recentEntries]);

  const activeApp = useMemo(
    () => (activeAppId ? allApps.find((app) => app.id === activeAppId) ?? null : null),
    [activeAppId, allApps],
  );

  // Terapkan tema gelap/terang ke <html> dan simpan di localStorage
  useEffect(() => {
    applyThemeToDocument(theme);
    saveTheme(theme);
  }, [theme]);

  // Terapkan bahasa ID/EN ke <html>, document.title (di Beranda), dan simpan di localStorage
  useEffect(() => {
    applyLocaleToDocument(locale);
    saveLocale(locale);
    if (!activeApp) {
      document.title = TRANSLATIONS[locale].documentTitle;
    }
  }, [locale, activeApp]);

  // Sinkronisasi URL canonical dan og:url secara dinamis untuk SEO
  useEffect(() => {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = canonicalUrl;
  }, []);

  // Sinkronisasi navigasi hash & popstate agar aman di-refresh tanpa error 404
  useEffect(() => {
    const handleLocationChange = () => {
      setActiveAppId(
        parseInitialAppRoute(window.location.pathname, window.location.hash),
      );
    };
    window.addEventListener('hashchange', handleLocationChange);
    window.addEventListener('popstate', handleLocationChange);
    return () => {
      window.removeEventListener('hashchange', handleLocationChange);
      window.removeEventListener('popstate', handleLocationChange);
    };
  }, []);

  // Reset kategori bila kategori aktif sudah terhapus bersama aplikasi kustom
  useEffect(() => {
    if (!categories.includes(selectedCategory)) {
      setSelectedCategory(ALL_CATEGORY);
    }
  }, [categories, selectedCategory]);

  // Catat riwayat setiap kali aplikasi aktif dibuka (termasuk via hash langsung)
  const recordOpened = useCallback((appId: string) => {
    setRecentEntries((prev) => {
      const nextIds = recordRecentApp(
        prev.map((e) => e.id),
        appId,
        MAX_RECENT_APPS,
      );
      const now = Date.now();
      const prevMap = new Map(prev.map((e) => [e.id, e.openedAt]));
      const nextEntries: RecentEntry[] = nextIds.map((id) => ({
        id,
        openedAt: id === appId ? now : prevMap.get(id) ?? now,
      }));
      saveRecentEntries(nextEntries);
      return nextEntries;
    });
  }, []);

  useEffect(() => {
    if (activeApp) {
      recordOpened(activeApp.id);
    }
  }, [activeApp?.id, recordOpened]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleToggleLocale = useCallback(() => {
    setLocale((prev) => (prev === 'id' ? 'en' : 'id'));
  }, []);

  const handleOpenApp = useCallback((app: AppItem) => {
    setActiveAppId(app.id);
    if (app.isInternal && app.route) {
      window.history.pushState(null, '', app.route);
      return;
    }
    const nextHash = buildAppHash(app.id);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
  }, []);

  const handleBackHome = useCallback(() => {
    setActiveAppId(null);
    if (window.location.pathname === '/eduzone-ai') {
      window.history.pushState(null, '', '/');
      return;
    }
    if (window.location.hash && window.location.hash !== '#') {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);

  const handleSaveNewApp = useCallback(
    (draft: NewAppDraft, normalizedUrl: string) => {
      const id = slugifyAppId(
        draft.name,
        allApps.map((app) => app.id),
      );
      const newApp: AppItem = {
        id,
        name: draft.name,
        description: draft.description,
        category: draft.category,
        url: normalizedUrl,
        icon: draft.icon,
        isCustom: true,
        addedAt: Date.now(),
      };
      setCustomApps((prev) => {
        const next = [...prev, newApp];
        saveCustomApps(next);
        return next;
      });
      setIsAddModalOpen(false);
    },
    [allApps],
  );

  const handleDeleteCustomApp = useCallback(
    (target: AppItem) => {
      if (!target.isCustom) return;
      setCustomApps((prev) => {
        const next = prev.filter((item) => item.id !== target.id);
        saveCustomApps(next);
        return next;
      });
      setRecentEntries((prev) => {
        const next = prev.filter((entry) => entry.id !== target.id);
        saveRecentEntries(next);
        return next;
      });
      if (activeAppId === target.id) {
        handleBackHome();
      }
    },
    [activeAppId, handleBackHome],
  );

  const handleClearRecents = useCallback(() => {
    setRecentEntries([]);
    saveRecentEntries([]);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory(ALL_CATEGORY);
  }, []);

  const handleCloseAddModal = useCallback(() => {
    setIsAddModalOpen(false);
  }, []);

  if (activeApp?.isInternal && activeApp.id === 'eduzone-ai') {
    return (
      <EduZoneAIApp
        locale={locale}
        onToggleLocale={handleToggleLocale}
        onBackToHub={handleBackHome}
      />
    );
  }

  if (activeApp) {
    return (
      <AppViewer
        app={activeApp}
        allApps={allApps}
        theme={theme}
        locale={locale}
        onToggleTheme={handleToggleTheme}
        onToggleLocale={handleToggleLocale}
        onBack={handleBackHome}
        onSelectApp={handleOpenApp}
      />
    );
  }

  return (
    <>
      <HomeView
        allApps={allApps}
        filteredApps={filteredApps}
        recentApps={recentApps}
        categories={categories}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        theme={theme}
        locale={locale}
        onToggleTheme={handleToggleTheme}
        onToggleLocale={handleToggleLocale}
        onSearchChange={setSearchQuery}
        onCategoryChange={setSelectedCategory}
        onOpenApp={handleOpenApp}
        onDeleteCustomApp={handleDeleteCustomApp}
        onClearRecents={handleClearRecents}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onResetFilters={handleResetFilters}
      />

      <AddAppModal
        open={isAddModalOpen}
        locale={locale}
        existingCategories={categories}
        onClose={handleCloseAddModal}
        onSave={handleSaveNewApp}
      />
    </>
  );
}
