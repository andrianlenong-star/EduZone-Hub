import type { AppIconKey, AppItem } from '../types/app';
import type { Locale } from './preferences';

export interface Translations {
  documentTitle: string;
  addApp: string;
  addAppShort: string;
  heading: string;
  subtitle: string;
  searchLabel: string;
  searchPlaceholder: string;
  clearSearchLabel: string;
  categoryFilterLabel: string;
  showingCount: (shown: number, total: number) => string;
  recentHeading: string;
  clearHistory: string;
  resumeAppLabel: (name: string) => string;
  catalogHeading: string;
  filteredHeading: string;
  customTag: string;
  openButton: string;
  openAppLabel: (name: string) => string;
  openNewTabLabel: (name: string) => string;
  openNewTabShort: string;
  openNewTabTitle: string;
  deleteAppLabel: (name: string) => string;
  deleteAppTitle: string;
  emptyTitle: string;
  emptyBody: (query: string, category: string) => string;
  showAllApps: string;
  addNewApp: string;
  backHome: string;
  backHomeShort: string;
  quickSwitchLabel: string;
  reload: string;
  reloadLabel: string;
  helpLabel: string;
  helpTitleAttr: string;
  helpTimedOutTitle: (name: string) => string;
  helpDefaultTitle: (name: string) => string;
  helpDescription: string;
  tryAgain: string;
  dismissHelp: string;
  loadingApp: (name: string) => string;
  invalidUrlTitle: string;
  invalidUrlBody: string;
  modalTitle: string;
  modalSubtitle: string;
  closeModalLabel: string;
  appNameLabel: string;
  appNamePlaceholder: string;
  appUrlLabel: string;
  appUrlPlaceholder: string;
  appCategoryLabel: string;
  newCategoryOption: string;
  newCategoryPlaceholder: string;
  newCategoryAria: string;
  appDescLabel: string;
  optionalTag: string;
  appDescPlaceholder: string;
  pickIconLabel: string;
  iconAria: (label: string) => string;
  cancel: string;
  saveApp: string;
  switchToDark: string;
  switchToLight: string;
  switchLanguageAria: string;
  validationNameRequired: string;
  validationNameMin: string;
  validationUrlRequired: string;
  validationUrlInvalid: string;
  validationCategoryRequired: string;
  justNow: string;
  minutesAgo: (n: number) => string;
  hoursAgo: (n: number) => string;
  daysAgo: (n: number) => string;
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  id: {
    documentTitle: 'EduZone Hub — Pusat Aplikasi Pembelajaran',
    addApp: 'Tambah Aplikasi',
    addAppShort: 'Tambah',
    heading: 'Semua Aplikasi EduZone',
    subtitle:
      'Akses media pembelajaran, permainan edukasi, dan kamus online dalam satu hub terpadu.',
    searchLabel: 'Cari aplikasi berdasarkan nama atau deskripsi',
    searchPlaceholder: 'Cari nama atau deskripsi...',
    clearSearchLabel: 'Hapus kata kunci pencarian',
    categoryFilterLabel: 'Filter kategori aplikasi',
    showingCount: (shown, total) => `Menampilkan ${shown} dari ${total} aplikasi`,
    recentHeading: 'Terakhir Dibuka',
    clearHistory: 'Hapus riwayat',
    resumeAppLabel: (name) => `Lanjutkan membuka ${name}`,
    catalogHeading: 'Daftar Aplikasi',
    filteredHeading: 'Hasil Filter',
    customTag: 'Kustom',
    openButton: 'Buka',
    openAppLabel: (name) => `Buka ${name}`,
    openNewTabLabel: (name) => `Buka ${name} di tab baru`,
    openNewTabShort: 'Buka di Tab Baru',
    openNewTabTitle: 'Buka di tab baru',
    deleteAppLabel: (name) => `Hapus ${name}`,
    deleteAppTitle: 'Hapus aplikasi kustom',
    emptyTitle: 'Aplikasi tidak ditemukan',
    emptyBody: (query, category) =>
      `Tidak ada aplikasi yang cocok dengan pencarian${
        query ? ` "${query}"` : ''
      }${category ? ` di kategori ${category}` : ''}.`,
    showAllApps: 'Tampilkan Semua Aplikasi',
    addNewApp: 'Tambah Aplikasi Baru',
    backHome: 'Kembali ke Beranda',
    backHomeShort: 'Beranda',
    quickSwitchLabel: 'Pindah cepat ke aplikasi lain',
    reload: 'Muat Ulang',
    reloadLabel: 'Muat Ulang aplikasi',
    helpLabel: 'Bantuan jika halaman tidak tampil',
    helpTitleAttr: 'Bantuan iframe',
    helpTimedOutTitle: (name) =>
      `${name} membutuhkan waktu lebih lama atau menolak tampil di iframe.`,
    helpDefaultTitle: (name) => `Tidak dapat melihat ${name}?`,
    helpDescription:
      'Beberapa situs membatasi penayangan di dalam frame demi keamanan. Anda tetap dapat membukanya langsung di tab baru.',
    tryAgain: 'Coba Lagi',
    dismissHelp: 'Tutup pesan bantuan',
    loadingApp: (name) => `Memuat ${name}...`,
    invalidUrlTitle: 'Tautan aplikasi tidak valid',
    invalidUrlBody: 'Alamat URL untuk aplikasi ini tidak aman atau tidak dapat dibuka.',
    modalTitle: 'Tambah Aplikasi Baru',
    modalSubtitle:
      'Simpan tautan aplikasi web ke browser ini agar mudah dibuka dari Beranda.',
    closeModalLabel: 'Tutup jendela tambah aplikasi',
    appNameLabel: 'Nama Aplikasi',
    appNamePlaceholder: 'Contoh: EduZone Matematika',
    appUrlLabel: 'URL Aplikasi',
    appUrlPlaceholder: 'https://nama-aplikasi.vercel.app/',
    appCategoryLabel: 'Kategori',
    newCategoryOption: '+ Kategori baru...',
    newCategoryPlaceholder: 'Masukkan nama kategori',
    newCategoryAria: 'Nama kategori baru',
    appDescLabel: 'Deskripsi Singkat',
    optionalTag: '(opsional)',
    appDescPlaceholder: 'Contoh: Latihan soal interaktif untuk siswa',
    pickIconLabel: 'Pilih Ikon',
    iconAria: (label) => `Ikon ${label}`,
    cancel: 'Batal',
    saveApp: 'Simpan Aplikasi',
    switchToDark: 'Aktifkan mode gelap',
    switchToLight: 'Aktifkan mode terang',
    switchLanguageAria: 'Ganti bahasa ke English',
    validationNameRequired: 'Nama aplikasi wajib diisi.',
    validationNameMin: 'Nama aplikasi minimal 2 karakter.',
    validationUrlRequired: 'URL aplikasi wajib diisi.',
    validationUrlInvalid:
      'Masukkan URL yang valid (contoh: https://contoh.vercel.app/).',
    validationCategoryRequired: 'Kategori wajib dipilih atau diisi.',
    justNow: 'Baru saja',
    minutesAgo: (n) => `${n} menit lalu`,
    hoursAgo: (n) => `${n} jam lalu`,
    daysAgo: (n) => `${n} hari lalu`,
  },
  en: {
    documentTitle: 'EduZone Hub — Learning App Center',
    addApp: 'Add App',
    addAppShort: 'Add',
    heading: 'All EduZone Apps',
    subtitle:
      'Access interactive learning media, educational games, and online dictionaries in one unified hub.',
    searchLabel: 'Search apps by name or description',
    searchPlaceholder: 'Search name or description...',
    clearSearchLabel: 'Clear search query',
    categoryFilterLabel: 'Filter apps by category',
    showingCount: (shown, total) => `Showing ${shown} of ${total} apps`,
    recentHeading: 'Recently Opened',
    clearHistory: 'Clear history',
    resumeAppLabel: (name) => `Reopen ${name}`,
    catalogHeading: 'Applications',
    filteredHeading: 'Filtered Results',
    customTag: 'Custom',
    openButton: 'Open',
    openAppLabel: (name) => `Open ${name}`,
    openNewTabLabel: (name) => `Open ${name} in a new tab`,
    openNewTabShort: 'Open in New Tab',
    openNewTabTitle: 'Open in new tab',
    deleteAppLabel: (name) => `Delete ${name}`,
    deleteAppTitle: 'Delete custom app',
    emptyTitle: 'No apps found',
    emptyBody: (query, category) =>
      `No applications match your search${query ? ` "${query}"` : ''}${
        category ? ` in ${category}` : ''
      }.`,
    showAllApps: 'Show All Apps',
    addNewApp: 'Add New App',
    backHome: 'Back to Home',
    backHomeShort: 'Home',
    quickSwitchLabel: 'Quick switch to another app',
    reload: 'Reload',
    reloadLabel: 'Reload app',
    helpLabel: 'Help if page does not display',
    helpTitleAttr: 'Iframe help',
    helpTimedOutTitle: (name) =>
      `${name} is taking longer than expected or refuses to load in an iframe.`,
    helpDefaultTitle: (name) => `Can't see ${name}?`,
    helpDescription:
      'Some sites restrict embedding inside frames for security. You can still open it directly in a new tab.',
    tryAgain: 'Try Again',
    dismissHelp: 'Dismiss help message',
    loadingApp: (name) => `Loading ${name}...`,
    invalidUrlTitle: 'Invalid app link',
    invalidUrlBody: 'The URL for this application is unsafe or cannot be opened.',
    modalTitle: 'Add New App',
    modalSubtitle:
      'Save a web app link in this browser for quick access from the Home screen.',
    closeModalLabel: 'Close add app dialog',
    appNameLabel: 'App Name',
    appNamePlaceholder: 'Example: EduZone Math',
    appUrlLabel: 'App URL',
    appUrlPlaceholder: 'https://your-app.vercel.app/',
    appCategoryLabel: 'Category',
    newCategoryOption: '+ New category...',
    newCategoryPlaceholder: 'Enter category name',
    newCategoryAria: 'New category name',
    appDescLabel: 'Short Description',
    optionalTag: '(optional)',
    appDescPlaceholder: 'Example: Interactive practice quizzes for students',
    pickIconLabel: 'Choose Icon',
    iconAria: (label) => `${label} icon`,
    cancel: 'Cancel',
    saveApp: 'Save App',
    switchToDark: 'Switch to dark mode',
    switchToLight: 'Switch to light mode',
    switchLanguageAria: 'Switch language to Bahasa Indonesia',
    validationNameRequired: 'App name is required.',
    validationNameMin: 'App name must be at least 2 characters.',
    validationUrlRequired: 'App URL is required.',
    validationUrlInvalid:
      'Enter a valid URL (example: https://example.vercel.app/).',
    validationCategoryRequired: 'Category is required.',
    justNow: 'Just now',
    minutesAgo: (n) => `${n}m ago`,
    hoursAgo: (n) => `${n}h ago`,
    daysAgo: (n) => `${n}d ago`,
  },
};

const CATEGORY_EN_MAP: Record<string, string> = {
  Semua: 'All',
  Edukasi: 'Education',
  'Permainan Edukasi': 'Educational Games',
  'Kamus Online': 'Online Dictionary',
  'AI Assistant': 'AI Assistant',
  Lainnya: 'Other',
};

const CATEGORY_ID_MAP: Record<string, string> = {
  'AI Assistant': 'Asisten AI',
};

const DEFAULT_APP_DESC_EN: Record<string, string> = {
  'eduzone-mpi-prompt': 'Interactive Learning Media Generator',
  'eduzone-komodo-word-save': 'Educational Word Scramble Game',
  'eduzone-linguaflow': 'Online Foreign Language Dictionary',
  'eduzone-kamus': 'Online Indonesian Dictionary',
  'eduzone-ai': 'Your Intelligent AI Creation and Learning Assistant',
};

const DEFAULT_APP_DESC_ID: Record<string, string> = {
  'eduzone-ai': 'Asisten AI Cerdas untuk Kreasi dan Pembelajaran Anda',
};

const ICON_LABEL_EN: Record<AppIconKey, string> = {
  'graduation-cap': 'Education',
  'gamepad-2': 'Quiz / Game',
  puzzle: 'Puzzle',
  languages: 'Languages',
  'book-open': 'Dictionary / Book',
  calculator: 'Math',
  'flask-conical': 'Science',
  'file-text': 'Document',
  compass: 'Explore',
  layers: 'Module',
  globe: 'General Web',
  sparkles: 'Creative',
};

export function getCategoryDisplayLabel(category: string, locale: Locale): string {
  if (locale === 'en') {
    return CATEGORY_EN_MAP[category] ?? category;
  }
  return CATEGORY_ID_MAP[category] ?? category;
}

export function getAppDescriptionDisplay(app: AppItem, locale: Locale): string {
  if (locale === 'en' && !app.isCustom && DEFAULT_APP_DESC_EN[app.id]) {
    return DEFAULT_APP_DESC_EN[app.id];
  }
  if (locale === 'id' && !app.isCustom && DEFAULT_APP_DESC_ID[app.id]) {
    return DEFAULT_APP_DESC_ID[app.id];
  }
  return app.description;
}

export function getIconDisplayLabel(
  key: AppIconKey,
  fallbackId: string,
  locale: Locale,
): string {
  if (locale === 'en') {
    return ICON_LABEL_EN[key] ?? fallbackId;
  }
  return fallbackId;
}
