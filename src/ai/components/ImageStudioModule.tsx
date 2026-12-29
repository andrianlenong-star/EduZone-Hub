import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  BookmarkPlus,
  Check,
  Download,
  Image as ImageIcon,
  Lock,
  Shuffle,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { buildSvgMarkup, renderImageToCanvas, type ImageComposeOptions } from '../imageEngine';
import { sanitizeDownloadFilename } from '../logic';
import { saveCreation, triggerDataUrlDownload, triggerTextDownload } from '../storage';
import {
  STUDIO_PALETTES,
  detectVisualTopic,
  extractTitleAndSubtitle,
  getImageCanvasDimensions,
  getPaletteById,
  recommendPaletteForTopic,
  type ImageStylePreset,
  type StudioAspectRatio,
  type VisualTopic,
} from '../studioLogic';
import type { AISettings, PublicAIConfig } from '../types';
import type { Locale } from '../../utils/preferences';

interface ImageStudioModuleProps {
  locale: Locale;
  config: PublicAIConfig | null;
  settings: AISettings;
  onCreationsUpdated: () => Promise<void>;
}

interface HistorySnapshot {
  id: string;
  title: string;
  prompt: string;
  aspectRatio: StudioAspectRatio;
  paletteId: string;
  topic: VisualTopic;
  style: ImageStylePreset;
  seed: number;
  dataUrl: string;
  saved?: boolean;
}

const TOPICS: Array<{ id: VisualTopic; idLabel: string; enLabel: string }> = [
  { id: 'education', idLabel: 'Edukasi Umum', enLabel: 'General Education' },
  { id: 'science', idLabel: 'Sains & Atom', enLabel: 'Science & Atom' },
  { id: 'space', idLabel: 'Luar Angkasa', enLabel: 'Space & Planets' },
  { id: 'nature', idLabel: 'Alam & Fotosintesis', enLabel: 'Nature & Growth' },
  { id: 'ocean', idLabel: 'Laut & Ekosistem', enLabel: 'Ocean & Waves' },
  { id: 'math', idLabel: 'Matematika & Grafik', enLabel: 'Math & Charts' },
  { id: 'tech', idLabel: 'Teknologi & Kode', enLabel: 'Tech & Code' },
  { id: 'history', idLabel: 'Sejarah & Budaya', enLabel: 'History & Culture' },
  { id: 'story', idLabel: 'Buku Cerita', enLabel: 'Storybook' },
  { id: 'character', idLabel: 'Karakter Maskot', enLabel: 'Mascot Character' },
];

const STYLES: Array<{ id: ImageStylePreset; idLabel: string; enLabel: string }> = [
  { id: 'educational', idLabel: 'Edukasi Modern', enLabel: 'Modern Educational' },
  { id: 'poster', idLabel: 'Poster Kartu', enLabel: 'Card Poster' },
  { id: 'infographic', idLabel: 'Infografis', enLabel: 'Infographic' },
  { id: 'storybook', idLabel: 'Buku Cerita', enLabel: 'Storybook' },
  { id: 'isometric-3d', idLabel: 'Geometris 3D Soft', enLabel: 'Soft Geometric' },
  { id: 'mascot', idLabel: 'Maskot Ramah', enLabel: 'Friendly Mascot' },
];

const RATIOS: StudioAspectRatio[] = ['1:1', '16:9', '9:16', '4:3', '3:4'];

export function ImageStudioModule({
  locale,
  config,
  onCreationsUpdated,
}: ImageStudioModuleProps) {
  const isId = locale === 'id';
  const paidImageEnabled = Boolean(config?.policy.allowImageGeneration);

  const [prompt, setPrompt] = useState(
    isId
      ? 'Ilustrasi tata surya dan planet Mars di luar angkasa. Belajar sains jadi menyenangkan bersama EduZone.'
      : 'Solar system and planet Mars illustration in deep space. Making science fun with EduZone.',
  );
  const [title, setTitle] = useState(
    isId ? 'Jelajah Tata Surya' : 'Explore the Solar System',
  );
  const [subtitle, setSubtitle] = useState(
    isId
      ? 'Belajar sains dan planet luar angkasa secara visual dan menyenangkan.'
      : 'Learn space science visually with clean illustrated cards.',
  );
  const [badge, setBadge] = useState(isId ? 'MEDIA EDUKASI' : 'EDU VISUAL');
  const [topic, setTopic] = useState<VisualTopic>('space');
  const [style, setStyle] = useState<ImageStylePreset>('poster');
  const [aspectRatio, setAspectRatio] = useState<StudioAspectRatio>('16:9');
  const [paletteId, setPaletteId] = useState('royal-violet');
  const [customBgColor, setCustomBgColor] = useState('');
  const [customAccentColor, setCustomAccentColor] = useState('');
  const [textAlign, setTextAlign] = useState<'left' | 'center' | 'right'>('left');
  const [fontScale, setFontScale] = useState(1);
  const [showDecorations, setShowDecorations] = useState(true);
  const [showFrame, setShowFrame] = useState(true);
  const [overlayOpacity, setOverlayOpacity] = useState(0.5);
  const [seed, setSeed] = useState(42);
  const [refImageUrl, setRefImageUrl] = useState<string | null>(null);
  const [refImageEl, setRefImageEl] = useState<HTMLImageElement | null>(null);

  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const composeOpts: ImageComposeOptions = {
    prompt,
    title,
    subtitle,
    badge,
    topic,
    style,
    aspectRatio,
    paletteId,
    customBgColor: customBgColor || undefined,
    customAccentColor: customAccentColor || undefined,
    textAlign,
    fontScale,
    showDecorations,
    showFrame,
    overlayOpacity,
    seed,
    backgroundImage: refImageEl,
  };

  useEffect(() => {
    if (!canvasRef.current) return;
    renderImageToCanvas(canvasRef.current, composeOpts);
  });

  useEffect(() => {
    if (!refImageUrl) {
      setRefImageEl(null);
      return;
    }
    const img = new Image();
    img.onload = () => setRefImageEl(img);
    img.onerror = () => {
      setRefImageEl(null);
      setError(isId ? 'Gagal memuat gambar latar.' : 'Failed to load background image.');
    };
    img.src = refImageUrl;
  }, [refImageUrl, isId]);

  const snapshotCurrent = (nextSeed: number, nextTitle: string, nextSubtitle: string, nextTopic: VisualTopic, nextPalette: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderImageToCanvas(canvas, {
      ...composeOpts,
      seed: nextSeed,
      title: nextTitle,
      subtitle: nextSubtitle,
      topic: nextTopic,
      paletteId: nextPalette,
    });
    const dataUrl = canvas.toDataURL('image/png');
    setHistory((prev) => [
      {
        id: `hist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: nextTitle,
        prompt,
        aspectRatio,
        paletteId: nextPalette,
        topic: nextTopic,
        style,
        seed: nextSeed,
        dataUrl,
      },
      ...prev.slice(0, 11),
    ]);
  };

  const handleGenerateFromPrompt = () => {
    setError(null);
    setSavedNotice(null);
    const detected = detectVisualTopic(prompt);
    const recPalette = recommendPaletteForTopic(detected);
    const extracted = extractTitleAndSubtitle(
      prompt,
      isId ? 'Ilustrasi EduZone AI' : 'EduZone AI Illustration',
    );
    const nextSeed = Math.floor(Math.random() * 99999) + 1;

    setTopic(detected);
    setPaletteId(recPalette);
    setCustomBgColor('');
    setCustomAccentColor('');
    setTitle(extracted.title);
    setSubtitle(extracted.subtitle);
    setSeed(nextSeed);

    window.requestAnimationFrame(() => {
      snapshotCurrent(nextSeed, extracted.title, extracted.subtitle, detected, recPalette);
    });
  };

  const handleRandomVariation = () => {
    const nextSeed = Math.floor(Math.random() * 99999) + 1;
    setSeed(nextSeed);
    window.requestAnimationFrame(() => {
      snapshotCurrent(nextSeed, title, subtitle, topic, paletteId);
    });
  };

  const handleUploadBg = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError(isId ? 'Pilih file gambar PNG/JPEG/WEBP.' : 'Select a PNG/JPEG/WEBP image file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setRefImageUrl(String(reader.result ?? ''));
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPng = () => {
    if (!canvasRef.current) return;
    renderImageToCanvas(canvasRef.current, composeOpts);
    const dataUrl = canvasRef.current.toDataURL('image/png');
    triggerDataUrlDownload(dataUrl, `${sanitizeDownloadFilename(title || 'eduzone-image')}.png`);
  };

  const handleDownloadSvg = () => {
    const svg = buildSvgMarkup(composeOpts);
    triggerTextDownload(
      svg,
      `${sanitizeDownloadFilename(title || 'eduzone-image')}.svg`,
      'image/svg+xml;charset=utf-8',
    );
  };

  const handleSaveToCreations = async () => {
    if (!canvasRef.current || isSaving) return;
    setIsSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      renderImageToCanvas(canvasRef.current, composeOpts);
      const dataUrl = canvasRef.current.toDataURL('image/png');
      const dims = getImageCanvasDimensions(aspectRatio);
      await saveCreation({
        id: `img-free-${Date.now()}`,
        category: 'image',
        title: title.trim() || 'EduZone Image',
        prompt: prompt.trim() || title.trim(),
        model: 'browser-canvas-studio',
        mimeType: 'image/png',
        dataUrl,
        metadata: {
          aspectRatio,
          paletteId,
          topic,
          style,
          width: dims.width,
          height: dims.height,
          zeroCost: true,
        },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await onCreationsUpdated();
      setSavedNotice(
        isId
          ? 'Gambar tersimpan di My Creations (IndexedDB lokal).'
          : 'Image saved to My Creations (local IndexedDB).',
      );
    } catch {
      setError(isId ? 'Gagal menyimpan gambar ke IndexedDB.' : 'Failed to save image to IndexedDB.');
    } finally {
      setIsSaving(false);
    }
  };

  const dims = getImageCanvasDimensions(aspectRatio);
  const activePalette = getPaletteById(paletteId);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-emerald-700/50 bg-emerald-950/30 px-4 py-3 text-xs leading-relaxed text-emerald-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold text-white">
                {isId
                  ? 'Mode Gratis Aktif — Browser Image Studio ($0 / Tanpa API Berbayar)'
                  : 'Free Mode Active — Browser Image Studio ($0 / No Paid API)'}
              </p>
              <p className="mt-0.5 text-emerald-200/90">
                {isId
                  ? 'Generasi ilustrasi vektor, poster edukasi, infografis, dan komposisi gambar berjalan langsung di browser menggunakan HTML5 Canvas & SVG.'
                  : 'Vector illustrations, educational posters, infographics, and image compositing run directly in your browser using HTML5 Canvas & SVG.'}
              </p>
            </div>
          </div>
          {!paidImageEnabled && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-700/60 bg-amber-950/50 px-2.5 py-1 text-[11px] font-medium text-amber-200">
              <Lock className="h-3 w-3" />
              <span>{isId ? 'API Gemini Image: Terkunci' : 'Gemini Image API: Locked'}</span>
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[390px_1fr]">
        {/* Controls panel */}
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-[#0a1224] p-5">
          <div>
            <label htmlFor="free-img-prompt" className="block text-xs font-semibold text-slate-200">
              {isId ? 'Prompt / Deskripsi Gambar' : 'Image Prompt / Description'}
            </label>
            <textarea
              id="free-img-prompt"
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isId
                  ? 'Contoh: Fotosintesis pada tumbuhan hijau. Proses cahaya menjadi energi.'
                  : 'Example: Photosynthesis in green plants. Turning light into energy.'
              }
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={handleGenerateFromPrompt}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isId ? 'Generate dari Prompt' : 'Generate from Prompt'}</span>
              </button>
              <button
                type="button"
                onClick={handleRandomVariation}
                title={isId ? 'Acak variasi komposisi' : 'Shuffle variation'}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{isId ? 'Variasi' : 'Vary'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-800 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {isId ? 'Editor Komposisi' : 'Composition Editor'}
            </h3>

            <div>
              <label htmlFor="free-img-title" className="block text-xs font-medium text-slate-300">
                {isId ? 'Judul Utama' : 'Headline Title'}
              </label>
              <input
                id="free-img-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="free-img-sub" className="block text-xs font-medium text-slate-300">
                {isId ? 'Subjudul / Keterangan' : 'Subtitle / Caption'}
              </label>
              <textarea
                id="free-img-sub"
                rows={2}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="free-img-badge" className="block text-xs font-medium text-slate-300">
                  {isId ? 'Label / Badge' : 'Badge Label'}
                </label>
                <input
                  id="free-img-badge"
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="free-img-ratio" className="block text-xs font-medium text-slate-300">
                  {isId ? 'Ukuran Kanvas' : 'Canvas Size'}
                </label>
                <select
                  id="free-img-ratio"
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as StudioAspectRatio)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  {RATIOS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="free-img-topic" className="block text-xs font-medium text-slate-300">
                  {isId ? 'Ilustrasi Topik' : 'Topic Artwork'}
                </label>
                <select
                  id="free-img-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as VisualTopic)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  {TOPICS.map((tp) => (
                    <option key={tp.id} value={tp.id}>
                      {isId ? tp.idLabel : tp.enLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="free-img-style" className="block text-xs font-medium text-slate-300">
                  {isId ? 'Gaya Visual' : 'Visual Style'}
                </label>
                <select
                  id="free-img-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as ImageStylePreset)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  {STYLES.map((st) => (
                    <option key={st.id} value={st.id}>
                      {isId ? st.idLabel : st.enLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">
                {isId ? 'Palet Warna & Latar' : 'Color Palette'}
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {STUDIO_PALETTES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPaletteId(p.id);
                      setCustomBgColor('');
                      setCustomAccentColor('');
                    }}
                    className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium cursor-pointer ${
                      paletteId === p.id && !customBgColor
                        ? 'border-blue-500 bg-blue-600/20 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ background: `linear-gradient(135deg, ${p.bgStart}, ${p.accent})` }}
                    />
                    <span className="truncate">{p.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300">
                  <span>{isId ? 'Warna Latar' : 'Custom BG'}</span>
                  <input
                    type="color"
                    value={customBgColor || activePalette.bgStart}
                    onChange={(e) => setCustomBgColor(e.target.value)}
                    className="h-5 w-7 cursor-pointer border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300">
                  <span>{isId ? 'Aksen' : 'Accent'}</span>
                  <input
                    type="color"
                    value={customAccentColor || activePalette.accent}
                    onChange={(e) => setCustomAccentColor(e.target.value)}
                    className="h-5 w-7 cursor-pointer border-0 bg-transparent"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="free-img-align" className="block text-xs font-medium text-slate-300">
                  {isId ? 'Perataan Teks' : 'Text Align'}
                </label>
                <select
                  id="free-img-align"
                  value={textAlign}
                  onChange={(e) => setTextAlign(e.target.value as 'left' | 'center' | 'right')}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-blue-500 focus:outline-none"
                >
                  <option value="left">{isId ? 'Kiri' : 'Left'}</option>
                  <option value="center">{isId ? 'Tengah' : 'Center'}</option>
                  <option value="right">{isId ? 'Kanan' : 'Right'}</option>
                </select>
              </div>
              <div>
                <label htmlFor="free-img-scale" className="block text-xs font-medium text-slate-300">
                  {isId ? `Ukuran Teks (${Math.round(fontScale * 100)}%)` : `Font Scale (${Math.round(fontScale * 100)}%)`}
                </label>
                <input
                  id="free-img-scale"
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.05}
                  value={fontScale}
                  onChange={(e) => setFontScale(Number(e.target.value))}
                  className="mt-2.5 w-full accent-blue-500"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300">
                {isId ? 'Unggah Gambar Latar (Edit / Overlay)' : 'Upload Background Photo (Overlay)'}
              </span>
              <div className="mt-1 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{isId ? 'Pilih Gambar' : 'Upload Image'}</span>
                </button>
                {refImageUrl && (
                  <button
                    type="button"
                    onClick={() => setRefImageUrl(null)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs text-slate-300 hover:bg-slate-800 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>{isId ? 'Hapus' : 'Clear'}</span>
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadBg}
                  className="hidden"
                />
              </div>
              {refImageUrl && (
                <label className="mt-2 block text-[11px] text-slate-300">
                  {isId ? `Kegelapan Overlay (${Math.round(overlayOpacity * 100)}%)` : `Overlay Tint (${Math.round(overlayOpacity * 100)}%)`}
                  <input
                    type="range"
                    min={0}
                    max={0.85}
                    step={0.05}
                    value={overlayOpacity}
                    onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                    className="mt-1 w-full accent-blue-500"
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showDecorations}
                  onChange={(e) => setShowDecorations(e.target.checked)}
                  className="accent-blue-500"
                />
                <span>{isId ? 'Elemen Dekoratif' : 'Decorations'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showFrame}
                  onChange={(e) => setShowFrame(e.target.checked)}
                  className="accent-blue-500"
                />
                <span>{isId ? 'Bingkai' : 'Frame'}</span>
              </label>
            </div>
          </div>
        </section>

        {/* Live canvas preview & export */}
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

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ImageIcon className="h-4 w-4 text-blue-400" />
              <span className="font-medium text-slate-200">
                {dims.width} × {dims.height} px ({aspectRatio})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 text-xs font-medium text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download SVG</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleSaveToCreations()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-violet-700/70 bg-violet-600/20 px-3 text-xs font-semibold text-violet-200 hover:bg-violet-600/35 disabled:opacity-50 cursor-pointer"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                <span>{isId ? 'Simpan ke My Creations' : 'Save to My Creations'}</span>
              </button>
            </div>
          </div>

          <div className="flex min-h-[360px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-3">
            <canvas
              ref={canvasRef}
              className="max-h-[540px] max-w-full rounded-lg shadow-2xl"
            />
          </div>

          {history.length > 0 && (
            <div className="border-t border-slate-800 pt-3">
              <h3 className="mb-2 text-xs font-semibold text-slate-300">
                {isId ? `Riwayat Variasi (${history.length})` : `Session History (${history.length})`}
              </h3>
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTitle(item.title);
                      setPrompt(item.prompt);
                      setAspectRatio(item.aspectRatio);
                      setPaletteId(item.paletteId);
                      setTopic(item.topic);
                      setStyle(item.style);
                      setSeed(item.seed);
                    }}
                    className="group w-28 shrink-0 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 text-left hover:border-blue-500 cursor-pointer"
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.title}
                      className="aspect-video w-full object-cover"
                    />
                    <p className="truncate px-2 py-1 text-[10px] text-slate-300 group-hover:text-white">
                      {item.title}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
