import {
  BookOpen,
  Calculator,
  Compass,
  FileText,
  FlaskConical,
  Gamepad2,
  Globe,
  GraduationCap,
  Languages,
  Layers,
  Puzzle,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { AppIconKey } from '../types/app';

export const APP_ICON_MAP: Record<AppIconKey, LucideIcon> = {
  'graduation-cap': GraduationCap,
  'gamepad-2': Gamepad2,
  puzzle: Puzzle,
  languages: Languages,
  'book-open': BookOpen,
  globe: Globe,
  calculator: Calculator,
  compass: Compass,
  layers: Layers,
  'flask-conical': FlaskConical,
  'file-text': FileText,
  sparkles: Sparkles,
};

export const APP_ICON_OPTIONS: { key: AppIconKey; label: string }[] = [
  { key: 'graduation-cap', label: 'Edukasi' },
  { key: 'gamepad-2', label: 'Kuis / Gim' },
  { key: 'puzzle', label: 'Teka-teki' },
  { key: 'languages', label: 'Bahasa Asing' },
  { key: 'book-open', label: 'Kamus / Buku' },
  { key: 'calculator', label: 'Matematika' },
  { key: 'flask-conical', label: 'Sains' },
  { key: 'file-text', label: 'Dokumen' },
  { key: 'compass', label: 'Jelajah' },
  { key: 'layers', label: 'Modul' },
  { key: 'globe', label: 'Web Umum' },
  { key: 'sparkles', label: 'Kreatif' },
];

export function getCategoryIconStyle(category: string): string {
  switch (category) {
    case 'Edukasi':
      return 'bg-sky-50 text-sky-700 ring-1 ring-sky-100 dark:bg-sky-950/70 dark:text-sky-300 dark:ring-sky-800/70';
    case 'Permainan Edukasi':
      return 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-300 dark:ring-emerald-800/70';
    case 'Kamus Online':
      return 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-800/70';
    case 'AI Assistant':
      return 'bg-violet-50 text-violet-700 ring-1 ring-violet-100 dark:bg-violet-950/70 dark:text-violet-300 dark:ring-violet-800/70';
    default:
      return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700';
  }
}

interface AppIconProps {
  icon: AppIconKey;
  className?: string;
}

export function AppIcon({ icon, className = 'h-5 w-5' }: AppIconProps) {
  const Icon = APP_ICON_MAP[icon] ?? Globe;
  return <Icon className={className} aria-hidden="true" />;
}
