import type { AppItem } from '../types/app';
import { sanitizeExternalUrl } from './hub';

const CUSTOM_APPS_KEY = 'eduzone_hub_custom_apps_v1';
const RECENT_APPS_KEY = 'eduzone_hub_recent_apps_v1';

export interface RecentEntry {
  id: string;
  openedAt: number;
}

export function loadCustomApps(): AppItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_APPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item): item is AppItem => {
        if (!item || typeof item !== 'object') return false;
        if (typeof item.id !== 'string' || typeof item.name !== 'string') return false;
        if (typeof item.url !== 'string') return false;
        return sanitizeExternalUrl(item.url) !== null;
      })
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        description: typeof item.description === 'string' ? item.description.trim() : '',
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category.trim()
            : 'Lainnya',
        url: sanitizeExternalUrl(item.url)!,
        icon: item.icon || 'globe',
        isCustom: true,
        addedAt: typeof item.addedAt === 'number' ? item.addedAt : undefined,
      }));
  } catch {
    return [];
  }
}

export function saveCustomApps(apps: AppItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_APPS_KEY, JSON.stringify(apps));
  } catch {
    // Abaikan error kuota/mode privat agar aplikasi tetap berjalan
  }
}

export function loadRecentEntries(): RecentEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_APPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map((item): RecentEntry | null => {
        if (typeof item === 'string') {
          return { id: item, openedAt: Date.now() };
        }
        if (
          item &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.openedAt === 'number'
        ) {
          return { id: item.id, openedAt: item.openedAt };
        }
        return null;
      })
      .filter((entry): entry is RecentEntry => entry !== null);
  } catch {
    return [];
  }
}

export function saveRecentEntries(entries: RecentEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENT_APPS_KEY, JSON.stringify(entries));
  } catch {
    // Abaikan error kuota/mode privat
  }
}
