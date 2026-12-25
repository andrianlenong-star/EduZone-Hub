import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { DEFAULT_CATEGORIES } from '../config/apps';
import type { AppIconKey, NewAppDraft } from '../types/app';
import { ALL_CATEGORY, validateAppDraft } from '../utils/hub';
import {
  getCategoryDisplayLabel,
  getIconDisplayLabel,
  TRANSLATIONS,
} from '../utils/i18n';
import type { Locale } from '../utils/preferences';
import { APP_ICON_OPTIONS, AppIcon } from './AppIcon';

const CUSTOM_CATEGORY_OPTION = '__custom__';

interface AddAppModalProps {
  open: boolean;
  locale: Locale;
  existingCategories: string[];
  onClose: () => void;
  onSave: (draft: NewAppDraft, normalizedUrl: string) => void;
}

export function AddAppModal({
  open,
  locale,
  existingCategories,
  onClose,
  onSave,
}: AddAppModalProps) {
  const t = TRANSLATIONS[locale];
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [categorySelect, setCategorySelect] = useState<string>(DEFAULT_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState<AppIconKey>('globe');
  const [errors, setErrors] = useState<
    Partial<Record<'name' | 'url' | 'category', string>>
  >({});

  const nameInputRef = useRef<HTMLInputElement>(null);

  const categoryOptions = Array.from(
    new Set([
      ...DEFAULT_CATEGORIES,
      ...existingCategories.filter((c) => c !== ALL_CATEGORY),
    ]),
  );

  useEffect(() => {
    if (!open) return;
    setName('');
    setUrl('');
    setCategorySelect(categoryOptions[0] ?? DEFAULT_CATEGORIES[0]);
    setCustomCategory('');
    setDescription('');
    setIcon('globe');
    setErrors({});

    const focusTimer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const resolvedCategory =
      categorySelect === CUSTOM_CATEGORY_OPTION ? customCategory : categorySelect;

    const draft: NewAppDraft = {
      name,
      url,
      category: resolvedCategory,
      description,
      icon,
    };

    const result = validateAppDraft(draft, locale);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    onSave(
      {
        ...draft,
        name: draft.name.trim(),
        description: draft.description.trim(),
        category: draft.category.trim(),
      },
      result.normalizedUrl,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] dark:bg-black/70"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-app-modal-title"
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="add-app-modal-title"
              className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
            >
              {t.modalTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeModalLabel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="app-name"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              {t.appNameLabel} <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <input
              ref={nameInputRef}
              id="app-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              placeholder={t.appNamePlaceholder}
              className={`mt-1.5 h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                errors.name
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500'
                  : 'border-slate-200 focus:border-sky-600 focus:ring-sky-600/15 dark:border-slate-700 dark:focus:border-sky-500 dark:focus:ring-sky-500/20'
              }`}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'app-name-error' : undefined}
            />
            {errors.name && (
              <p
                id="app-name-error"
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="app-url"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              {t.appUrlLabel} <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <input
              id="app-url"
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (errors.url) setErrors((prev) => ({ ...prev, url: undefined }));
              }}
              placeholder={t.appUrlPlaceholder}
              className={`mt-1.5 h-10 w-full rounded-xl border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 ${
                errors.url
                  ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500'
                  : 'border-slate-200 focus:border-sky-600 focus:ring-sky-600/15 dark:border-slate-700 dark:focus:border-sky-500 dark:focus:ring-sky-500/20'
              }`}
              aria-invalid={Boolean(errors.url)}
              aria-describedby={errors.url ? 'app-url-error' : undefined}
            />
            {errors.url && (
              <p
                id="app-url-error"
                className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
              >
                {errors.url}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="app-category"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              {t.appCategoryLabel}{' '}
              <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <div className="relative mt-1.5">
              <select
                id="app-category"
                value={categorySelect}
                onChange={(e) => {
                  setCategorySelect(e.target.value);
                  if (errors.category) {
                    setErrors((prev) => ({ ...prev, category: undefined }));
                  }
                }}
                className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-3.5 pr-9 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-sky-500 dark:focus:ring-sky-500/20 cursor-pointer"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryDisplayLabel(cat, locale)}
                  </option>
                ))}
                <option value={CUSTOM_CATEGORY_OPTION}>{t.newCategoryOption}</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
            </div>

            {categorySelect === CUSTOM_CATEGORY_OPTION && (
              <input
                type="text"
                aria-label={t.newCategoryAria}
                value={customCategory}
                onChange={(e) => {
                  setCustomCategory(e.target.value);
                  if (errors.category) {
                    setErrors((prev) => ({ ...prev, category: undefined }));
                  }
                }}
                placeholder={t.newCategoryPlaceholder}
                className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500"
              />
            )}

            {errors.category && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {errors.category}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="app-description"
              className="block text-sm font-medium text-slate-800 dark:text-slate-200"
            >
              {t.appDescLabel}{' '}
              <span className="font-normal text-slate-400 dark:text-slate-500">
                {t.optionalTag}
              </span>
            </label>
            <input
              id="app-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.appDescPlaceholder}
              className="mt-1.5 h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-500 dark:focus:ring-sky-500/20"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
              {t.pickIconLabel}
            </span>
            <div className="mt-2 grid grid-cols-6 gap-2">
              {APP_ICON_OPTIONS.map((option) => {
                const selected = icon === option.key;
                const displayLabel = getIconDisplayLabel(
                  option.key,
                  option.label,
                  locale,
                );
                return (
                  <button
                    key={option.key}
                    type="button"
                    aria-pressed={selected}
                    aria-label={t.iconAria(displayLabel)}
                    title={displayLabel}
                    onClick={() => setIcon(option.key)}
                    className={`flex h-10 items-center justify-center rounded-xl border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      selected
                        ? 'border-sky-700 bg-sky-50 text-sky-700 dark:border-sky-500 dark:bg-sky-950/70 dark:text-sky-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-slate-200'
                    }`}
                  >
                    <AppIcon icon={option.key} className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-5 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-sky-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-sky-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 dark:bg-sky-600 dark:hover:bg-sky-500 dark:focus-visible:ring-offset-slate-900 cursor-pointer"
            >
              {t.saveApp}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
