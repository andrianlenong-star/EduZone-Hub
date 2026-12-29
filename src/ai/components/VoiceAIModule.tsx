import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  ShieldCheck,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  AIClientError,
  streamChatCompletion,
  synthesizeSpeechAPI,
  transcribeAudioAPI,
} from '../api';
import { AI_I18N } from '../i18n';
import { stripDataUrlPrefix } from '../logic';
import { saveCreation, triggerDataUrlDownload } from '../storage';
import type { AISettings, PublicAIConfig } from '../types';
import type { Locale } from '../../utils/preferences';

interface VoiceAIModuleProps {
  locale: Locale;
  config: PublicAIConfig | null;
  settings: AISettings;
  onCreationsUpdated: () => Promise<void>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceAIModule({
  locale,
  config,
  settings,
  onCreationsUpdated,
}: VoiceAIModuleProps) {
  const t = AI_I18N[locale].voice;
  const serverAudioEnabled = Boolean(config?.policy.allowServerAudio);
  const [transcript, setTranscript] = useState('');
  const [ttsText, setTtsText] = useState('');
  const [voice, setVoice] = useState<string>(settings.defaultVoice || 'Kore');
  const [lang, setLang] = useState<string>(locale === 'en' ? 'en-US' : 'id-ID');
  const [style, setStyle] = useState('');
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioSaved, setAudioSaved] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [isDictating, setIsDictating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [isSpeakingBrowser, setIsSpeakingBrowser] = useState(false);
  const [isPausedBrowser, setIsPausedBrowser] = useState(false);

  const [convoInput, setConvoInput] = useState('');
  const [convoReply, setConvoReply] = useState('');
  const [isConvoBusy, setIsConvoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const voices = config?.voiceCapabilities.voices ?? ['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'];
  const languages = config?.voiceCapabilities.languages ?? [
    { code: 'id-ID', label: 'Bahasa Indonesia' },
    { code: 'en-US', label: 'English (US)' },
    { code: 'en-GB', label: 'English (UK)' },
  ];

  useEffect(() => {
    return () => {
      recorderRef.current?.stop();
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleDictation = () => {
    setError(null);
    if (isDictating) {
      recognitionRef.current?.stop();
      setIsDictating(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError(
        locale === 'id'
          ? 'Browser ini belum mendukung Web Speech API. Gunakan rekam audio atau unggah file audio untuk transkripsi Gemini.'
          : 'This browser does not support Web Speech API dictation. Use Record Audio or Upload Audio for Gemini transcription.',
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (ev) => {
      let added = '';
      for (let i = 0; i < ev.results.length; i += 1) {
        added += (added ? ' ' : '') + ev.results[i][0].transcript;
      }
      setTranscript(added.trim());
    };
    rec.onerror = (ev) => {
      const code = ev.error;
      if (code === 'aborted') {
        setIsDictating(false);
        return;
      }
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        setError(
          locale === 'id'
            ? 'Akses mikrofon ditolak oleh browser atau iframe. Izinkan izin mikrofon di pengaturan situs browser (ikon gembok di address bar), atau buka aplikasi di tab baru lalu coba lagi.'
            : 'Microphone access was blocked by the browser or iframe. Allow microphone permission in your browser site settings (lock icon in the address bar), or open the app in a new tab and try again.',
        );
      } else if (code === 'audio-capture') {
        setError(
          locale === 'id'
            ? 'Tidak ada mikrofon yang terdeteksi pada perangkat ini. Pastikan mikrofon terpasang dan tidak sedang dipakai aplikasi lain.'
            : 'No microphone was detected on this device. Make sure a microphone is connected and not in use by another app.',
        );
      } else if (code === 'no-speech') {
        setError(
          locale === 'id'
            ? 'Tidak ada suara terdeteksi. Coba bicara lebih dekat ke mikrofon lalu tekan Dikte Live kembali.'
            : 'No speech was detected. Try speaking closer to the microphone and click Live Dictation again.',
        );
      } else if (code === 'network') {
        setError(
          locale === 'id'
            ? 'Layanan pengenalan suara browser mengalami gangguan jaringan. Periksa koneksi internet Anda.'
            : 'Browser speech recognition encountered a network error. Please check your internet connection.',
        );
      } else {
        setError(
          locale === 'id'
            ? `Dikte suara tidak dapat dimulai (${code}).`
            : `Voice dictation could not start (${code}).`,
        );
      }
      setIsDictating(false);
    };
    rec.onend = () => setIsDictating(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setIsDictating(true);
    } catch {
      setIsDictating(false);
      setError(
        locale === 'id'
          ? 'Gagal mengaktifkan mikrofon. Pastikan izin mikrofon diberikan di browser atau buka di tab baru.'
          : 'Failed to start the microphone. Make sure microphone permission is allowed in your browser or open in a new tab.',
      );
    }
  };

  const transcribeBlob = async (blob: Blob) => {
    setIsTranscribing(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Failed to read audio.'));
        reader.readAsDataURL(blob);
      });
      const res = await transcribeAudioAPI({
        audioBase64: stripDataUrlPrefix(dataUrl),
        mimeType: blob.type || 'audio/webm',
        language: lang.startsWith('en') ? 'en' : 'id',
        model: settings.transcribeModel,
      });
      setTranscript(res.text);
    } catch (err) {
      setError(
        err instanceof AIClientError
          ? `${err.message}${err.hint ? ` ${err.hint}` : ''}`
          : err instanceof Error
            ? err.message
            : 'Audio transcription failed.',
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleToggleRecording = async () => {
    if (!serverAudioEnabled) return;
    setError(null);
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        void transcribeBlob(blob);
      };
      recorderRef.current = rec;
      rec.start();
      setIsRecording(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Microphone access failed: ${err.message}`
          : 'Could not access microphone.',
      );
    }
  };

  const handleAudioUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!serverAudioEnabled) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void transcribeBlob(file);
  };

  const speakWithBrowser = (textToSpeak: string) => {
    if (!textToSpeak.trim()) return;
    if (!('speechSynthesis' in window)) {
      setError('Browser Speech Synthesis is not supported.');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(textToSpeak);
    utter.lang = lang;
    utter.onstart = () => {
      setIsSpeakingBrowser(true);
      setIsPausedBrowser(false);
    };
    utter.onend = () => {
      setIsSpeakingBrowser(false);
      setIsPausedBrowser(false);
    };
    utter.onerror = () => {
      setIsSpeakingBrowser(false);
      setIsPausedBrowser(false);
    };
    window.speechSynthesis.speak(utter);
  };

  const handleGeminiTTS = async () => {
    if (!serverAudioEnabled || !ttsText.trim() || isSynthesizing) return;
    setIsSynthesizing(true);
    setError(null);
    setAudioSaved(false);
    try {
      const res = await synthesizeSpeechAPI({
        text: ttsText.trim(),
        voice,
        language: lang,
        style: style.trim() || undefined,
        model: settings.ttsModel,
      });
      setAudioDataUrl(`data:${res.mimeType};base64,${res.audioBase64}`);
    } catch (err) {
      setError(
        err instanceof AIClientError
          ? `${err.message}${err.hint ? ` ${err.hint}` : ''}`
          : err instanceof Error
            ? err.message
            : 'TTS synthesis failed.',
      );
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleSaveAudio = async () => {
    if (!audioDataUrl) return;
    try {
      await saveCreation({
        id: `aud-${crypto.randomUUID()}`,
        category: 'audio',
        title: ttsText.trim().slice(0, 60) || 'Generated Speech',
        prompt: ttsText.trim(),
        model: settings.ttsModel,
        mimeType: 'audio/wav',
        dataUrl: audioDataUrl,
        metadata: { voice, language: lang },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      setAudioSaved(true);
      await onCreationsUpdated();
    } catch {
      setError(locale === 'id' ? 'Gagal menyimpan audio.' : 'Failed to save audio.');
    }
  };

  const handleVoiceConversation = async () => {
    const promptText = convoInput.trim() || transcript.trim();
    if (!promptText || isConvoBusy) return;
    setIsConvoBusy(true);
    setConvoReply('');
    setError(null);

    try {
      const controller = new AbortController();
      let full = '';
      await streamChatCompletion({
        messages: [{ role: 'user', content: promptText }],
        model: settings.chatModel,
        language: lang.startsWith('en') ? 'en' : 'id',
        signal: controller.signal,
        onDelta: (delta) => {
          full += delta;
          setConvoReply(full);
        },
      });
      if (full.trim()) {
        speakWithBrowser(full.slice(0, 600));
      }
    } catch (err) {
      setError(
        err instanceof AIClientError
          ? `${err.message}${err.hint ? ` ${err.hint}` : ''}`
          : err instanceof Error
            ? err.message
            : 'Voice conversation failed.',
      );
    } finally {
      setIsConvoBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {!serverAudioEnabled && (
        <div className="rounded-xl border border-blue-800/60 bg-blue-950/35 px-4 py-3 text-xs leading-relaxed text-blue-100">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
            <div>
              <p className="font-semibold text-white">
                {locale === 'id'
                  ? 'Kebijakan FREE-FIRST Aktif — Fitur Suara Browser Tetap Gratis'
                  : 'FREE-FIRST Policy Active — Browser-Native Voice Features Enabled'}
              </p>
              <p className="mt-0.5 text-blue-200/90">
                {locale === 'id'
                  ? 'Dikte suara browser (Speech Recognition), pembacaan suara browser (Speech Synthesis), dan percakapan suara cepat tetap aktif tanpa biaya. Layanan server Gemini TTS dan transkripsi audio dinonaktifkan hingga persetujuan billing.'
                  : 'Browser-native Speech Recognition, Speech Synthesis, and Quick Voice Conversation remain active for free. Server-side Gemini TTS and audio transcription are disabled until billing is approved.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-800/70 bg-rose-950/40 p-3.5 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Speech to Text */}
        <section className="rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
          <h2 className="text-base font-semibold text-white">{t.sttTitle}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleToggleDictation}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                isDictating
                  ? 'bg-rose-600 text-white'
                  : 'bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {isDictating ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span>{isDictating ? t.stopRecording : t.liveMicBrowser}</span>
            </button>

            <button
              type="button"
              disabled={!serverAudioEnabled}
              title={
                !serverAudioEnabled
                  ? locale === 'id'
                    ? 'Dinonaktifkan di mode FREE-FIRST hingga billing disetujui'
                    : 'Disabled in FREE-FIRST mode until billing is approved'
                  : undefined
              }
              onClick={() => void handleToggleRecording()}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer ${
                isRecording
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {!serverAudioEnabled ? (
                <Lock className="h-3.5 w-3.5 text-amber-400" />
              ) : isRecording ? (
                <Square className="h-3.5 w-3.5 fill-current" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
              <span>{isRecording ? t.stopRecording : t.transcribeAI}</span>
            </button>

            <button
              type="button"
              disabled={!serverAudioEnabled}
              title={
                !serverAudioEnabled
                  ? locale === 'id'
                    ? 'Dinonaktifkan di mode FREE-FIRST hingga billing disetujui'
                    : 'Disabled in FREE-FIRST mode until billing is approved'
                  : undefined
              }
              onClick={() => audioInputRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
            >
              {!serverAudioEnabled ? (
                <Lock className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{t.uploadAudio}</span>
            </button>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioUpload}
              className="hidden"
            />
          </div>

          <div className="mt-4">
            {isTranscribing ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                <span>Transcribing audio with Gemini…</span>
              </div>
            ) : (
              <textarea
                rows={6}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={
                  locale === 'id'
                    ? 'Hasil transkripsi suara akan muncul di sini...'
                    : 'Transcription output will appear here...'
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            )}
          </div>
        </section>

        {/* Text to Speech */}
        <section className="rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
          <h2 className="text-base font-semibold text-white">{t.ttsTitle}</h2>
          <div className="mt-4 space-y-3">
            <textarea
              rows={4}
              value={ttsText}
              onChange={(e) => setTtsText(e.target.value)}
              placeholder={t.textToReadPlaceholder}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="voice-lang" className="block text-xs font-medium text-slate-300">
                  {t.langLabel}
                </label>
                <select
                  id="voice-lang"
                  value={lang}
                  onChange={(e) => setLang(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="voice-name" className="block text-xs font-medium text-slate-300">
                  {t.voiceLabel}
                </label>
                <select
                  id="voice-name"
                  value={voice}
                  onChange={(e) => setVoice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  {voices.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <input
              type="text"
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              placeholder={t.stylePlaceholder}
              aria-label={t.styleLabel}
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!ttsText.trim()}
                onClick={() => speakWithBrowser(ttsText)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>{t.speakBrowser}</span>
              </button>

              <button
                type="button"
                disabled={!serverAudioEnabled || !ttsText.trim() || isSynthesizing}
                title={
                  !serverAudioEnabled
                    ? locale === 'id'
                      ? 'Dinonaktifkan di mode FREE-FIRST hingga billing disetujui'
                      : 'Disabled in FREE-FIRST mode until billing is approved'
                    : undefined
                }
                onClick={() => void handleGeminiTTS()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 text-xs font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                {!serverAudioEnabled ? (
                  <Lock className="h-3.5 w-3.5" />
                ) : isSynthesizing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                <span>{t.generateGeminiAudio}</span>
              </button>

              {isSpeakingBrowser && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (isPausedBrowser) {
                        window.speechSynthesis.resume();
                        setIsPausedBrowser(false);
                      } else {
                        window.speechSynthesis.pause();
                        setIsPausedBrowser(true);
                      }
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl border border-slate-700 px-3 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    {isPausedBrowser ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    <span>{isPausedBrowser ? t.resume : t.pause}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      window.speechSynthesis.cancel();
                      setIsSpeakingBrowser(false);
                      setIsPausedBrowser(false);
                    }}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-rose-600 px-3 text-xs text-white cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>{t.stop}</span>
                  </button>
                </>
              )}
            </div>

            {audioDataUrl && (
              <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                <audio controls src={audioDataUrl} className="w-full" />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => triggerDataUrlDownload(audioDataUrl, 'eduzone-ai-speech.wav')}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-medium text-white hover:bg-slate-700 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t.downloadAudio}</span>
                  </button>
                  <button
                    type="button"
                    disabled={audioSaved}
                    onClick={() => void handleSaveAudio()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-500 disabled:bg-emerald-700 cursor-pointer"
                  >
                    {audioSaved ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                    <span>{audioSaved ? 'Saved' : t.saveAudio}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick voice conversation */}
      <section className="rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
        <h2 className="text-base font-semibold text-white">{t.convoTitle}</h2>
        <p className="mt-1 text-xs text-slate-400">{t.convoHint}</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={convoInput}
            onChange={(e) => setConvoInput(e.target.value)}
            placeholder={
              transcript ||
              (locale === 'id'
                ? 'Ketik pesan singkat atau gunakan dikte suara...'
                : 'Type a quick prompt or use voice dictation...')
            }
            className="h-11 flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={isConvoBusy || (!convoInput.trim() && !transcript.trim())}
            onClick={() => void handleVoiceConversation()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-45 cursor-pointer"
          >
            {isConvoBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{t.convoSend}</span>
          </button>
        </div>
        {convoReply && (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-sm leading-relaxed text-slate-200 whitespace-pre-wrap">
            {convoReply}
          </div>
        )}
      </section>
    </div>
  );
}
