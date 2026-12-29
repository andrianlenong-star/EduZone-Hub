import type { AppItem } from '../types/app';

/**
 * Konfigurasi utama daftar aplikasi bawaan EduZone Hub.
 * Tambah, edit, atau hapus objek di dalam array ini untuk memperbarui katalog bawaan.
 */
export const DEFAULT_APPS: AppItem[] = [
  {
    id: 'eduzone-mpi-prompt',
    name: 'EduZone MPI prompt',
    description: 'Generator Media Pembelajaran Interaktif',
    category: 'Edukasi',
    url: 'https://ez-mpi-andrian.vercel.app/',
    icon: 'graduation-cap',
  },
  {
    id: 'eduzone-quiz',
    name: 'EduZone Quiz',
    description: '',
    category: 'Permainan Edukasi',
    url: 'https://eduzone-games.vercel.app/',
    icon: 'gamepad-2',
  },
  {
    id: 'eduzone-komodo-word-save',
    name: 'EduZone Komodo Word Save',
    description: 'Permainan Edukasi Susun Huruf',
    category: 'Permainan Edukasi',
    url: 'https://ez-komodo-save.vercel.app/',
    icon: 'puzzle',
  },
  {
    id: 'eduzone-linguaflow',
    name: 'EduZone Linguaflow',
    description: 'Kamus Online Bahasa Asing',
    category: 'Kamus Online',
    url: 'https://ez-linguaflow-sus9.vercel.app/',
    icon: 'languages',
  },
  {
    id: 'eduzone-kamus',
    name: 'EduZone Kamus',
    description: 'Kamus Online Bahasa Indonesia',
    category: 'Kamus Online',
    url: 'https://ez-kamus-online.vercel.app/',
    icon: 'book-open',
  },
  {
    id: 'eduzone-ai',
    name: 'EduZone AI',
    description: 'Your Intelligent AI Creation and Learning Assistant',
    category: 'AI Assistant',
    url: '/eduzone-ai',
    route: '/eduzone-ai',
    isInternal: true,
    icon: 'sparkles',
  },
];

export const DEFAULT_CATEGORIES = [
  'Edukasi',
  'Permainan Edukasi',
  'Kamus Online',
  'AI Assistant',
] as const;

export const IFRAME_ALLOW_POLICY =
  'clipboard-read; clipboard-write; microphone; camera; fullscreen';
