import { Lock, ShieldCheck, X } from 'lucide-react';
import type { AISettings, AIModelOption, PublicAIConfig } from '../types';
import { AI_I18N } from '../i18n';
import type { Locale } from '../../utils/preferences';

interface SettingsModalProps {
  open: boolean;
  locale: Locale;
  config: PublicAIConfig | null;
  settings: AISettings;
  onChange: (next: AISettings) => void;
  onClose: () => void;
}

function ModelSelect({
  id,
  label,
  value,
  options,
  paidBadge,
  freeBadge,
  lockedLabel,
  disabled = false,
  disablePaidOptions = false,
  disabledNote,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: AIModelOption[];
  paidBadge: string;
  freeBadge: string;
  lockedLabel: string;
  disabled?: boolean;
  disablePaidOptions?: boolean;
  disabledNote?: string;
  onChange: (value: string) => void;
}) {
  const selected = options.find((o) => o.id === value);
  return (
    <div>
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium text-slate-200">
        <span>{label}</span>
        {disabled && <Lock className="h-3.5 w-3.5 text-amber-400" />}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {options.map((opt) => {
          const isOptLocked = disablePaidOptions && opt.requiresPaidKey;
          return (
            <option key={opt.id} value={opt.id} disabled={isOptLocked}>
              {opt.label} ({opt.requiresPaidKey ? paidBadge : freeBadge}
              {isOptLocked ? ` — ${lockedLabel}` : ''})
            </option>
          );
        })}
      </select>
      {disabledNote ? (
        <p className="mt-1 text-xs text-amber-300/90">{disabledNote}</p>
      ) : (
        selected && <p className="mt-1 text-xs text-slate-400">{selected.description}</p>
      )}
    </div>
  );
}

export function SettingsModal({
  open,
  locale,
  config,
  settings,
  onChange,
  onClose,
}: SettingsModalProps) {
  if (!open) return null;
  const t = AI_I18N[locale].settingsModal;

  const chatOptions = config?.models.chat ?? [];
  const imageOptions = config?.models.image ?? [];
  const videoOptions = config?.models.video ?? [];
  const ttsOptions = config?.models.tts ?? [];
  const transcribeOptions = config?.models.transcribe ?? [];

  const paidChatEnabled = Boolean(config?.policy.allowPaidChatModels);
  const imageEnabled = Boolean(config?.policy.allowImageGeneration);
  const videoEnabled = Boolean(config?.policy.allowVideoGeneration);
  const serverAudioEnabled = Boolean(config?.policy.allowServerAudio);
  const isFreeFirstMode = config?.policy.mode !== 'paid-approved';
  const lockedLabel = locale === 'id' ? 'Terkunci' : 'Locked';
  const lockedNote =
    locale === 'id'
      ? 'Dinonaktifkan di mode FREE-FIRST hingga persetujuan billing.'
      : 'Disabled under FREE-FIRST policy until billing approval.';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-800 bg-[#0c1324] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 id="ai-settings-title" className="text-lg font-semibold text-white">
              {t.title}
            </h2>
            <p className="mt-1 text-sm text-slate-400">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.done}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isFreeFirstMode && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-700/60 bg-amber-950/35 p-3 text-xs leading-relaxed text-amber-100">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <span className="font-semibold">
                {locale === 'id' ? 'Kebijakan FREE-FIRST Aktif: ' : 'FREE-FIRST Policy Active: '}
              </span>
              {locale === 'id'
                ? 'Model chat berbayar, Image Studio, Video Studio, serta TTS/transkripsi server dikunci hingga persetujuan billing eksplisit.'
                : 'Paid chat models, Image Studio, Video Studio, and server-side TTS/transcription are locked until explicit billing approval.'}
            </div>
          </div>
        )}

        <div className="mt-5 space-y-4">
          {chatOptions.length > 0 && (
            <ModelSelect
              id="cfg-chat-model"
              label={t.chatModel}
              value={settings.chatModel}
              options={chatOptions}
              paidBadge={t.paidBadge}
              freeBadge={t.freeTierBadge}
              lockedLabel={lockedLabel}
              disablePaidOptions={!paidChatEnabled}
              onChange={(chatModel) => onChange({ ...settings, chatModel })}
            />
          )}

          <div>
            <label htmlFor="cfg-thinking" className="block text-sm font-medium text-slate-200">
              {t.thinkingLevel}
            </label>
            <select
              id="cfg-thinking"
              value={settings.thinkingLevel}
              onChange={(e) =>
                onChange({
                  ...settings,
                  thinkingLevel: e.target.value as AISettings['thinkingLevel'],
                })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            >
              <option value="minimal">Minimal</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>

          {imageOptions.length > 0 && (
            <ModelSelect
              id="cfg-image-model"
              label={t.imageModel}
              value={settings.imageModel}
              options={imageOptions}
              paidBadge={t.paidBadge}
              freeBadge={t.freeTierBadge}
              lockedLabel={lockedLabel}
              disabled={!imageEnabled}
              disabledNote={!imageEnabled ? lockedNote : undefined}
              onChange={(imageModel) => onChange({ ...settings, imageModel })}
            />
          )}

          {videoOptions.length > 0 && (
            <ModelSelect
              id="cfg-video-model"
              label={t.videoModel}
              value={settings.videoModel}
              options={videoOptions}
              paidBadge={t.paidBadge}
              freeBadge={t.freeTierBadge}
              lockedLabel={lockedLabel}
              disabled={!videoEnabled}
              disabledNote={!videoEnabled ? lockedNote : undefined}
              onChange={(videoModel) => onChange({ ...settings, videoModel })}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {ttsOptions.length > 0 && (
              <ModelSelect
                id="cfg-tts-model"
                label={t.ttsModel}
                value={settings.ttsModel}
                options={ttsOptions}
                paidBadge={t.paidBadge}
                freeBadge={t.freeTierBadge}
                lockedLabel={lockedLabel}
                disabled={!serverAudioEnabled}
                disabledNote={!serverAudioEnabled ? lockedNote : undefined}
                onChange={(ttsModel) => onChange({ ...settings, ttsModel })}
              />
            )}
            {transcribeOptions.length > 0 && (
              <ModelSelect
                id="cfg-transcribe-model"
                label={t.transcribeModel}
                value={settings.transcribeModel}
                options={transcribeOptions}
                paidBadge={t.paidBadge}
                freeBadge={t.freeTierBadge}
                lockedLabel={lockedLabel}
                disabled={!serverAudioEnabled}
                disabledNote={!serverAudioEnabled ? lockedNote : undefined}
                onChange={(transcribeModel) => onChange({ ...settings, transcribeModel })}
              />
            )}
          </div>

          <div>
            <label htmlFor="cfg-sys-prompt" className="block text-sm font-medium text-slate-200">
              {t.systemInstruction}
            </label>
            <textarea
              id="cfg-sys-prompt"
              rows={3}
              value={settings.systemInstruction}
              onChange={(e) => onChange({ ...settings, systemInstruction: e.target.value })}
              placeholder={t.systemInstructionPlaceholder}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
            />
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-blue-900/60 bg-blue-950/35 p-3.5 text-xs leading-relaxed text-blue-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
            <span>{t.apiNote}</span>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 cursor-pointer"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
