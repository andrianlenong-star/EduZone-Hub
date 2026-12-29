import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Film,
  Loader2,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { formatBytes, sanitizeDownloadFilename } from '../logic';
import { saveCreation } from '../storage';
import {
  STUDIO_PALETTES,
  findActiveScene,
  getTotalVideoDuration,
  getVideoCanvasDimensions,
  parseScriptToScenes,
  pickSupportedVideoFormat,
  supportsNativeMp4,
  type VideoAspectRatio,
  type VideoMotifType,
  type VideoScene,
  type VideoTransitionType,
} from '../studioLogic';
import {
  drawVideoFrame,
  preloadSceneImages,
  renderScenesToVideo,
  type RenderedVideoResult,
} from '../videoEngine';
import type { AISettings, PublicAIConfig } from '../types';
import type { Locale } from '../../utils/preferences';

interface VideoStudioModuleProps {
  locale: Locale;
  config: PublicAIConfig | null;
  settings: AISettings;
  onCreationsUpdated: () => Promise<void>;
}

function createStarterScenes(isId: boolean): VideoScene[] {
  return [
    {
      id: 'starter-1',
      title: isId ? 'Mengenal Fotosintesis' : 'Understanding Photosynthesis',
      subtitle: isId
        ? 'Tumbuhan mengubah cahaya matahari, air, dan karbon dioksida menjadi energi.'
        : 'Plants transform sunlight, water, and carbon dioxide into energy.',
      durationSec: 3,
      paletteId: 'emerald-bio',
      transition: 'fade',
      motif: 'stars',
    },
    {
      id: 'starter-2',
      title: isId ? 'Peran Klorofil & Oksigen' : 'Chlorophyll & Oxygen',
      subtitle: isId
        ? 'Klorofil menyerap cahaya di daun lalu melepaskan oksigen yang kita hirup.'
        : 'Chlorophyll absorbs sunlight in leaves and releases fresh oxygen.',
      durationSec: 3,
      paletteId: 'ocean-cyan',
      transition: 'slide-left',
      motif: 'waves',
    },
    {
      id: 'starter-3',
      title: isId ? 'Ayo Jaga Lingkungan!' : 'Protect Our Planet!',
      subtitle: isId
        ? 'Setiap pohon berperan menjaga keseimbangan udara dan kehidupan di Bumi.'
        : 'Every tree helps keep Earth’s air clean and ecosystems balanced.',
      durationSec: 3,
      paletteId: 'midnight-edu',
      transition: 'zoom',
      motif: 'geometry',
    },
  ];
}

export function VideoStudioModule({
  locale,
  config,
  onCreationsUpdated,
}: VideoStudioModuleProps) {
  const isId = locale === 'id';
  const paidVideoEnabled = Boolean(config?.policy.allowVideoGeneration);

  const [scenes, setScenes] = useState<VideoScene[]>(() => createStarterScenes(isId));
  const [selectedSceneId, setSelectedSceneId] = useState<string>('starter-1');
  const [scriptText, setScriptText] = useState('');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [showProgressBar, setShowProgressBar] = useState(true);
  const [narratePreview, setNarratePreview] = useState(false);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{ percent: number; sceneTitle: string } | null>(null);
  const [renderedVideo, setRenderedVideo] = useState<RenderedVideoResult | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const rafRef = useRef<number>(0);
  const playStartRef = useRef<number>(0);
  const lastSpokenIdxRef = useRef<number>(-1);
  const abortRef = useRef<AbortController | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const sceneImageInputRef = useRef<HTMLInputElement | null>(null);

  const supportedFormat = useMemo(() => {
    if (typeof MediaRecorder === 'undefined') return null;
    return pickSupportedVideoFormat((mime) => MediaRecorder.isTypeSupported(mime));
  }, []);

  const hasNativeMp4 = useMemo(() => {
    if (typeof MediaRecorder === 'undefined') return false;
    return supportsNativeMp4((mime) => MediaRecorder.isTypeSupported(mime));
  }, []);

  const totalDuration = useMemo(() => getTotalVideoDuration(scenes), [scenes]);
  const selectedScene = scenes.find((s) => s.id === selectedSceneId) ?? scenes[0] ?? null;

  // Keep image cache warm whenever scenes change
  useEffect(() => {
    let active = true;
    void preloadSceneImages(scenes).then((cache) => {
      if (!active) return;
      imageCacheRef.current = cache;
      if (previewCanvasRef.current) {
        const ctx = previewCanvasRef.current.getContext('2d');
        const { width, height } = getVideoCanvasDimensions(aspectRatio);
        if (ctx) {
          drawVideoFrame(ctx, width, height, scenes, elapsedSec, cache, showProgressBar);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [scenes, aspectRatio, showProgressBar, elapsedSec]);

  // Cleanup object URLs & speech synthesis on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      abortRef.current?.abort();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (renderedVideo?.url) {
        URL.revokeObjectURL(renderedVideo.url);
      }
    };
  }, [renderedVideo]);

  // Redraw preview canvas when idle
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const { width, height } = getVideoCanvasDimensions(aspectRatio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      drawVideoFrame(ctx, width, height, scenes, elapsedSec, imageCacheRef.current, showProgressBar);
    }
  }, [scenes, aspectRatio, showProgressBar, elapsedSec]);

  // Preview playback loop
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const startOffset = elapsedSec >= totalDuration ? 0 : elapsedSec;
    playStartRef.current = performance.now() - startOffset * 1000;
    lastSpokenIdxRef.current = -1;

    const tick = () => {
      const next = (performance.now() - playStartRef.current) / 1000;
      if (next >= totalDuration) {
        setElapsedSec(totalDuration);
        setIsPlaying(false);
        return;
      }
      setElapsedSec(next);

      if (narratePreview && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const active = findActiveScene(scenes, next);
        if (active && active.index !== lastSpokenIdxRef.current) {
          lastSpokenIdxRef.current = active.index;
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(
            `${active.scene.title}. ${active.scene.subtitle}`,
          );
          utter.lang = isId ? 'id-ID' : 'en-US';
          window.speechSynthesis.speak(utter);
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, totalDuration, narratePreview, isId]);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeech();
    } else {
      if (elapsedSec >= totalDuration) setElapsedSec(0);
      setIsPlaying(true);
    }
  };

  const handleRestartPreview = () => {
    stopSpeech();
    setElapsedSec(0);
    setIsPlaying(true);
  };

  const handleParseScript = () => {
    const parsed = parseScriptToScenes(scriptText, 3);
    if (parsed.length === 0) {
      setError(
        isId
          ? 'Masukkan naskah minimal satu paragraf atau gunakan format Scene 1: Judul.'
          : 'Enter at least one paragraph or use Scene 1: Title format.',
      );
      return;
    }
    setError(null);
    setIsPlaying(false);
    setElapsedSec(0);
    setScenes(parsed);
    setSelectedSceneId(parsed[0].id);
  };

  const updateSelectedScene = (patch: Partial<VideoScene>) => {
    if (!selectedScene) return;
    setScenes((prev) =>
      prev.map((s) => (s.id === selectedScene.id ? { ...s, ...patch } : s)),
    );
  };

  const handleAddScene = () => {
    const id = `scene-${Date.now()}`;
    const next: VideoScene = {
      id,
      title: isId ? `Scene Baru ${scenes.length + 1}` : `New Scene ${scenes.length + 1}`,
      subtitle: isId
        ? 'Tambahkan penjelasan atau narasi edukasi di sini.'
        : 'Add your explanation or educational narration here.',
      durationSec: 3,
      paletteId: STUDIO_PALETTES[scenes.length % STUDIO_PALETTES.length].id,
      transition: 'fade',
      motif: 'auto',
    };
    setScenes((prev) => [...prev, next]);
    setSelectedSceneId(id);
  };

  const handleDuplicateScene = () => {
    if (!selectedScene) return;
    const id = `scene-${Date.now()}`;
    const copy: VideoScene = { ...selectedScene, id, title: `${selectedScene.title} (Copy)` };
    const idx = scenes.findIndex((s) => s.id === selectedScene.id);
    const next = [...scenes];
    next.splice(idx + 1, 0, copy);
    setScenes(next);
    setSelectedSceneId(id);
  };

  const handleMoveScene = (dir: -1 | 1) => {
    if (!selectedScene) return;
    const idx = scenes.findIndex((s) => s.id === selectedScene.id);
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    const next = [...scenes];
    [next[idx], next[target]] = [next[target], next[idx]];
    setScenes(next);
  };

  const handleDeleteScene = () => {
    if (scenes.length <= 1 || !selectedScene) return;
    const remaining = scenes.filter((s) => s.id !== selectedScene.id);
    setScenes(remaining);
    setSelectedSceneId(remaining[0].id);
    setElapsedSec(0);
  };

  const handleUploadSceneImage = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => updateSelectedScene({ imageDataUrl: String(reader.result ?? '') });
    reader.readAsDataURL(file);
  };

  const handleUploadAudio = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioFile(file);
  };

  const handleRenderVideo = async () => {
    if (isRendering || scenes.length === 0) return;
    setIsPlaying(false);
    stopSpeech();
    setError(null);
    setSavedNotice(null);
    setIsRendering(true);
    setRenderProgress({ percent: 0, sceneTitle: scenes[0].title });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await renderScenesToVideo({
        scenes,
        aspectRatio,
        showProgressBar,
        fps: 30,
        audioFile,
        signal: controller.signal,
        onProgress: (info) => setRenderProgress({ percent: info.percent, sceneTitle: info.sceneTitle }),
      });
      setRenderedVideo(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video rendering failed.');
    } finally {
      setIsRendering(false);
      setRenderProgress(null);
      abortRef.current = null;
    }
  };

  const handleDownloadVideo = () => {
    if (!renderedVideo) return;
    const base = sanitizeDownloadFilename(scenes[0]?.title || 'eduzone-video');
    const a = document.createElement('a');
    a.href = renderedVideo.url;
    a.download = `${base}.${renderedVideo.extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleSaveToCreations = async () => {
    if (!renderedVideo) return;
    setError(null);
    setSavedNotice(null);

    try {
      const saveBinary = renderedVideo.sizeBytes <= 14 * 1024 * 1024;
      let dataUrl: string | undefined;
      if (saveBinary) {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result ?? ''));
          reader.onerror = () => reject(new Error('Failed to encode video for local storage.'));
          reader.readAsDataURL(renderedVideo.blob);
        });
      }

      await saveCreation({
        id: `vid-free-${Date.now()}`,
        category: 'video',
        title: scenes[0]?.title || 'EduZone Video',
        prompt: scenes.map((s) => `${s.title}: ${s.subtitle}`).join('\n'),
        model: 'browser-mediarecorder-studio',
        mimeType: renderedVideo.mimeType,
        dataUrl,
        textContent: scenes
          .map((s, i) => `Scene ${i + 1} (${s.durationSec}s): ${s.title} — ${s.subtitle}`)
          .join('\n'),
        metadata: {
          aspectRatio,
          sceneCount: scenes.length,
          durationSec: renderedVideo.durationSec,
          sizeBytes: renderedVideo.sizeBytes,
          extension: renderedVideo.extension,
          zeroCost: true,
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await onCreationsUpdated();
      setSavedNotice(
        saveBinary
          ? isId
            ? 'Video tersimpan di My Creations (IndexedDB lokal) dan dapat diputar ulang.'
            : 'Video saved to My Creations (local IndexedDB) and ready to replay.'
          : isId
            ? 'Metadata video tersimpan (ukuran >14 MB, silakan unduh file WebM langsung).'
            : 'Video metadata saved (size >14 MB, please download the WebM file directly).',
      );
    } catch {
      setError(isId ? 'Gagal menyimpan video ke IndexedDB.' : 'Failed to save video to IndexedDB.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 px-4 py-3 text-xs leading-relaxed text-emerald-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold text-white">
                {isId
                  ? 'Mode Gratis Aktif — Browser Video Studio ($0 / Tanpa API Berbayar)'
                  : 'Free Mode Active — Browser Video Studio ($0 / No Paid API)'}
              </p>
              <p className="mt-0.5 text-emerald-200/90">
                {supportedFormat
                  ? isId
                    ? `Merender video nyata langsung di browser via HTML5 Canvas & MediaRecorder (${supportedFormat.label}).${hasNativeMp4 ? ' MP4 native tersedia di browser ini.' : ' Ekspor MP4 tidak tersedia native di browser ini, gunakan WebM.'}`
                    : `Renders real video locally via HTML5 Canvas & MediaRecorder (${supportedFormat.label}).${hasNativeMp4 ? ' Native MP4 supported.' : ' Native MP4 not available in this browser; exports WebM.'}`
                  : isId
                    ? 'Browser ini belum mendukung perekaman MediaRecorder.'
                    : 'This browser does not support MediaRecorder export.'}
              </p>
            </div>
          </div>
          {!paidVideoEnabled && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-700/60 bg-amber-950/50 px-2.5 py-1 text-[11px] font-medium text-amber-200">
              <Lock className="h-3 w-3" />
              <span>{isId ? 'API Gemini Video: Terkunci' : 'Gemini Video API: Locked'}</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[400px_1fr]">
        {/* Left: Script + Scene editor */}
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
          <div>
            <label htmlFor="vid-script" className="block text-xs font-semibold text-slate-200">
              {isId ? 'Naskah Otomatis → Scene' : 'Script → Auto Scenes'}
            </label>
            <textarea
              id="vid-script"
              rows={4}
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              placeholder={
                isId
                  ? 'Scene 1: Judul\nPenjelasan singkat...\n\nScene 2: Poin Utama\nIsi materi...'
                  : 'Scene 1: Title\nShort narration...\n\nScene 2: Key Point\nExplanation...'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleParseScript}
              className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-blue-700/70 bg-blue-600/20 text-xs font-semibold text-blue-200 hover:bg-blue-600/35 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isId ? 'Buat Scene dari Naskah' : 'Generate Scenes from Script'}</span>
            </button>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                {isId ? `Editor Scene (${scenes.length})` : `Scene Editor (${scenes.length})`}
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleAddScene}
                  title={isId ? 'Tambah scene' : 'Add scene'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDuplicateScene}
                  title={isId ? 'Duplikat' : 'Duplicate'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveScene(-1)}
                  title={isId ? 'Geser atas' : 'Move up'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveScene(1)}
                  title={isId ? 'Geser bawah' : 'Move down'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={scenes.length <= 1}
                  onClick={handleDeleteScene}
                  title={isId ? 'Hapus scene' : 'Delete scene'}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-rose-300 hover:bg-rose-950 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {selectedScene && (
              <div className="space-y-3">
                <div>
                  <label htmlFor="scene-title" className="block text-xs font-medium text-slate-300">
                    {isId ? 'Judul Scene' : 'Scene Title'}
                  </label>
                  <input
                    id="scene-title"
                    type="text"
                    value={selectedScene.title}
                    onChange={(e) => updateSelectedScene({ title: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="scene-sub" className="block text-xs font-medium text-slate-300">
                    {isId ? 'Subtitle / Narasi' : 'Subtitle / Narration'}
                  </label>
                  <textarea
                    id="scene-sub"
                    rows={2}
                    value={selectedScene.subtitle}
                    onChange={(e) => updateSelectedScene({ subtitle: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="scene-dur" className="block text-xs font-medium text-slate-300">
                      {isId ? `Durasi (${selectedScene.durationSec}d)` : `Duration (${selectedScene.durationSec}s)`}
                    </label>
                    <input
                      id="scene-dur"
                      type="range"
                      min={2}
                      max={15}
                      step={1}
                      value={selectedScene.durationSec}
                      onChange={(e) => updateSelectedScene({ durationSec: Number(e.target.value) })}
                      className="mt-2.5 w-full accent-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="scene-trans" className="block text-xs font-medium text-slate-300">
                      {isId ? 'Transisi' : 'Transition'}
                    </label>
                    <select
                      id="scene-trans"
                      value={selectedScene.transition}
                      onChange={(e) =>
                        updateSelectedScene({ transition: e.target.value as VideoTransitionType })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                    >
                      <option value="fade">Fade</option>
                      <option value="slide-left">Slide Left</option>
                      <option value="zoom">Zoom</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="scene-palette" className="block text-xs font-medium text-slate-300">
                      {isId ? 'Tema Warna' : 'Color Theme'}
                    </label>
                    <select
                      id="scene-palette"
                      value={selectedScene.paletteId}
                      onChange={(e) => updateSelectedScene({ paletteId: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                    >
                      {STUDIO_PALETTES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="scene-motif" className="block text-xs font-medium text-slate-300">
                      {isId ? 'Animasi Objek' : 'Motion Motif'}
                    </label>
                    <select
                      id="scene-motif"
                      value={selectedScene.motif}
                      onChange={(e) =>
                        updateSelectedScene({ motif: e.target.value as VideoMotifType })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                    >
                      <option value="auto">Auto</option>
                      <option value="stars">{isId ? 'Bintang / Lingkaran' : 'Orbs'}</option>
                      <option value="geometry">{isId ? 'Geometri Putar' : 'Geometry'}</option>
                      <option value="waves">{isId ? 'Gelombang' : 'Waves'}</option>
                      <option value="minimal">Minimal</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-300">
                    {isId ? 'Gambar Slideshow Scene (opsional)' : 'Scene Background Image (optional)'}
                  </span>
                  <div className="mt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => sceneImageInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{isId ? 'Unggah Gambar' : 'Upload Image'}</span>
                    </button>
                    {selectedScene.imageDataUrl && (
                      <button
                        type="button"
                        onClick={() => updateSelectedScene({ imageDataUrl: undefined })}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-700 px-2 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{isId ? 'Hapus' : 'Clear'}</span>
                      </button>
                    )}
                    <input
                      ref={sceneImageInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleUploadSceneImage}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5 border-t border-slate-800 pt-4">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="vid-ratio-free" className="block text-xs font-medium text-slate-300">
                  {isId ? 'Rasio Video' : 'Aspect Ratio'}
                </label>
                <select
                  id="vid-ratio-free"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as VideoAspectRatio)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="16:9">16:9 (1280×720)</option>
                  <option value="9:16">9:16 (720×1280)</option>
                  <option value="1:1">1:1 (720×720)</option>
                </select>
              </div>
              <div className="flex flex-col justify-end">
                <label className="flex items-center gap-2 pb-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showProgressBar}
                    onChange={(e) => setShowProgressBar(e.target.checked)}
                    className="accent-blue-500"
                  />
                  <span>{isId ? 'Progress Bar' : 'Progress Bar'}</span>
                </label>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">
                {isId ? 'Audio / Narasi File (tertanam di WebM)' : 'Audio / Narration Track (embedded in WebM)'}
              </span>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{isId ? 'Pilih Audio' : 'Upload Audio'}</span>
                </button>
                {audioFile && (
                  <span className="inline-flex max-w-[180px] items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-[11px] text-emerald-300">
                    <span className="truncate">{audioFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setAudioFile(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadAudio}
                  className="hidden"
                />
              </div>
              <label className="mt-2 flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={narratePreview}
                  onChange={(e) => setNarratePreview(e.target.checked)}
                  className="accent-blue-500"
                />
                <span>
                  {isId
                    ? 'Bacakan subtitle saat Preview (Speech Synthesis browser)'
                    : 'Speak subtitles during Preview (browser Speech Synthesis)'}
                </span>
              </label>
            </div>
          </div>
        </section>

        {/* Right: Preview + Timeline + Render Output */}
        <section className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-[#080f1f] p-5">
          {error && (
            <div className="rounded-xl border border-rose-800/70 bg-rose-950/40 p-3 text-xs text-rose-200">
              {error}
            </div>
          )}
          {savedNotice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-700/60 bg-emerald-950/40 p-3 text-xs text-emerald-200">
              <Check className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{savedNotice}</span>
            </div>
          )}

          {/* Preview Canvas */}
          <div className="flex items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2">
            <canvas
              ref={previewCanvasRef}
              className="max-h-[420px] max-w-full rounded-lg shadow-xl"
            />
          </div>

          {/* Playback + Render Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Preview'}</span>
              </button>
              <button
                type="button"
                onClick={handleRestartPreview}
                aria-label="Restart preview"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <span className="tabular-nums text-xs text-slate-400">
                {elapsedSec.toFixed(1)}s / {totalDuration}s
              </span>
            </div>

            {isRendering ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2 rounded-xl border border-blue-700/60 bg-blue-950/40 px-3 py-1.5 text-xs text-blue-200">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {renderProgress?.percent ?? 0}% · {renderProgress?.sceneTitle ?? ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="inline-flex h-9 items-center gap-1 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                  <span>Cancel</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!supportedFormat || scenes.length === 0}
                onClick={() => void handleRenderVideo()}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-45 cursor-pointer"
              >
                <Film className="h-4 w-4" />
                <span>
                  {isId
                    ? `Render Video (${supportedFormat?.extension.toUpperCase() ?? 'WebM'})`
                    : `Render Video (${supportedFormat?.extension.toUpperCase() ?? 'WebM'})`}
                </span>
              </button>
            )}
          </div>

          {/* Interactive Timeline */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>{isId ? 'Timeline Scene' : 'Scene Timeline'}</span>
              <span>{isId ? `Total: ${totalDuration} detik` : `Total: ${totalDuration}s`}</span>
            </div>
            <div className="flex h-12 w-full gap-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-1">
              {scenes.map((scene, idx) => {
                const isSelected = scene.id === selectedScene?.id;
                const widthPct = Math.max(8, (scene.durationSec / Math.max(1, totalDuration)) * 100);
                return (
                  <button
                    key={scene.id}
                    type="button"
                    style={{ width: `${widthPct}%` }}
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedSceneId(scene.id);
                      const offset = scenes
                        .slice(0, idx)
                        .reduce((acc, s) => acc + s.durationSec, 0);
                      setElapsedSec(offset + 0.1);
                    }}
                    className={`flex min-w-0 flex-col items-start justify-center rounded-lg px-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600/35 ring-1 ring-blue-400 text-white'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span className="w-full truncate text-[10px] font-semibold">
                      {idx + 1}. {scene.title}
                    </span>
                    <span className="text-[9px] opacity-75">{scene.durationSec}s</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exported Real Video Output */}
          {renderedVideo && (
            <div className="space-y-3 rounded-xl border border-emerald-800/50 bg-slate-900/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-emerald-300">
                  {isId ? 'Hasil Ekspor Video Siap Diputar & Diunduh' : 'Exported Video Ready to Play & Download'}
                </span>
                <span className="tabular-nums text-slate-400">
                  {renderedVideo.formatLabel} · {renderedVideo.durationSec}s · {formatBytes(renderedVideo.sizeBytes)}
                </span>
              </div>

              <video
                controls
                src={renderedVideo.url}
                className="max-h-[340px] w-full rounded-lg border border-slate-800 bg-black"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadVideo}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {isId
                      ? `Download Video (.${renderedVideo.extension})`
                      : `Download Video (.${renderedVideo.extension})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleSaveToCreations()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-violet-700/70 bg-violet-600/20 px-3.5 text-xs font-semibold text-violet-200 hover:bg-violet-600/35 cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  <span>{isId ? 'Simpan ke My Creations' : 'Save to My Creations'}</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
