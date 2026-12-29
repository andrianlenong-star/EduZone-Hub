import type { AppItem, NewAppDraft } from '../types/app';
import type { Locale } from './preferences';
import { TRANSLATIONS } from './i18n';

export const ALL_CATEGORY = 'Semua';
export const MAX_RECENT_APPS = 4;

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<'name' | 'url' | 'category', string>>;
  normalizedUrl: string;
}

/**
 * Memastikan URL hanya memakai protokol aman (http/https).
 * Mengembalikan null bila tidak valid atau berisiko (mis. javascript:).
 */
export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function validateAppDraft(
  draft: NewAppDraft,
  locale: Locale = 'id',
): ValidationResult {
  const t = TRANSLATIONS[locale];
  const errors: Partial<Record<'name' | 'url' | 'category', string>> = {};
  const trimmedName = draft.name.trim();
  const trimmedCategory = draft.category.trim();
  const normalizedUrl = sanitizeExternalUrl(draft.url);

  if (!trimmedName) {
    errors.name = t.validationNameRequired;
  } else if (trimmedName.length < 2) {
    errors.name = t.validationNameMin;
  }

  if (!draft.url.trim()) {
    errors.url = t.validationUrlRequired;
  } else if (!normalizedUrl) {
    errors.url = t.validationUrlInvalid;
  }

  if (!trimmedCategory) {
    errors.category = t.validationCategoryRequired;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedUrl: normalizedUrl ?? '',
  };
}

export function slugifyAppId(name: string, existingIds: Iterable<string>): string {
  const used = new Set(existingIds);
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'aplikasi';

  if (!used.has(base)) return base;

  let counter = 2;
  while (used.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

export function getCategories(apps: AppItem[]): string[] {
  const unique = new Set<string>();
  for (const app of apps) {
    const cat = app.category.trim();
    if (cat) unique.add(cat);
  }
  return [ALL_CATEGORY, ...Array.from(unique)];
}

export function filterApps(
  apps: AppItem[],
  query: string,
  category: string,
): AppItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  const activeCategory = category.trim();

  return apps.filter((app) => {
    const matchesCategory =
      !activeCategory ||
      activeCategory === ALL_CATEGORY ||
      app.category === activeCategory;

    if (!matchesCategory) return false;
    if (!normalizedQuery) return true;

    const haystack = `${app.name} ${app.description} ${app.category}`.toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function recordRecentApp(
  currentIds: string[],
  appId: string,
  maxItems = MAX_RECENT_APPS,
): string[] {
  const next = [appId, ...currentIds.filter((id) => id !== appId)];
  return next.slice(0, Math.max(1, maxItems));
}

export function resolveRecentApps(recentIds: string[], apps: AppItem[]): AppItem[] {
  const byId = new Map(apps.map((app) => [app.id, app]));
  const result: AppItem[] = [];
  for (const id of recentIds) {
    const found = byId.get(id);
    if (found) result.push(found);
  }
  return result;
}

export function parseHashRoute(hash: string): string | null {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned) return null;

  if (cleaned === 'eduzone-ai') {
    return 'eduzone-ai';
  }

  if (cleaned.startsWith('app/')) {
    const rawId = cleaned.slice(4).trim();
    if (!rawId) return null;
    try {
      return decodeURIComponent(rawId);
    } catch {
      return rawId;
    }
  }
  return null;
}

export function parseInitialAppRoute(pathname: string, hash: string): string | null {
  const normalizedPath = pathname.replace(/\/+$/, '');
  if (normalizedPath === '/eduzone-ai') {
    return 'eduzone-ai';
  }
  return parseHashRoute(hash);
}

export function buildAppHash(appId: string | null): string {
  if (!appId) return '#';
  if (appId === 'eduzone-ai') return '#/eduzone-ai';
  return `#app/${encodeURIComponent(appId)}`;
}

export function extractHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function formatRelativeTimeId(
  timestamp: number | undefined,
  locale: Locale = 'id',
): string | null {
  if (!timestamp) return null;
  const t = TRANSLATIONS[locale];
  const diffMs = Date.now() - timestamp;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return t.justNow;
  if (diffMin < 60) return t.minutesAgo(diffMin);
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return t.hoursAgo(diffHour);
  const diffDay = Math.floor(diffHour / 24);
  return t.daysAgo(diffDay);
}
