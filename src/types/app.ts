export type AppIconKey =
  | 'sparkles'
  | 'graduation-cap'
  | 'gamepad-2'
  | 'puzzle'
  | 'languages'
  | 'book-open'
  | 'globe'
  | 'calculator'
  | 'compass'
  | 'layers'
  | 'flask-conical'
  | 'file-text';

export interface AppItem {
  id: string;
  name: string;
  description: string;
  category: string;
  url: string;
  icon: AppIconKey;
  isCustom?: boolean;
  isInternal?: boolean;
  route?: string;
  addedAt?: number;
}

export interface NewAppDraft {
  name: string;
  description: string;
  category: string;
  url: string;
  icon: AppIconKey;
}
