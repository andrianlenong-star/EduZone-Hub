export type StudioAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type VideoAspectRatio = '16:9' | '9:16' | '1:1';

export type VisualTopic =
  | 'science'
  | 'space'
  | 'nature'
  | 'ocean'
  | 'math'
  | 'tech'
  | 'history'
  | 'education'
  | 'story'
  | 'character';

export type ImageStylePreset =
  | 'educational'
  | 'poster'
  | 'storybook'
  | 'infographic'
  | 'isometric-3d'
  | 'mascot';

export type VideoTransitionType = 'fade' | 'slide-left' | 'zoom';
export type VideoMotifType = 'auto' | 'stars' | 'geometry' | 'waves' | 'minimal';

export interface ColorPalette {
  id: string;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  secondary: string;
  surface: string;
  text: string;
  mutedText: string;
}

export interface VideoScene {
  id: string;
  title: string;
  subtitle: string;
  durationSec: number;
  paletteId: string;
  transition: VideoTransitionType;
  motif: VideoMotifType;
  imageDataUrl?: string;
}

export const STUDIO_PALETTES: ColorPalette[] = [
  {
    id: 'midnight-edu',
    label: 'Midnight Navy',
    bgStart: '#0b1630',
    bgEnd: '#1e1b4b',
    accent: '#3b82f6',
    secondary: '#a78bfa',
    surface: 'rgba(15, 23, 42, 0.78)',
    text: '#f8fafc',
    mutedText: '#cbd5e1',
  },
  {
    id: 'emerald-bio',
    label: 'Emerald Nature',
    bgStart: '#062c2b',
    bgEnd: '#0f4c5c',
    accent: '#34d399',
    secondary: '#fbbf24',
    surface: 'rgba(6, 44, 43, 0.76)',
    text: '#f0fdf4',
    mutedText: '#bbf7d0',
  },
  {
    id: 'sunset-poster',
    label: 'Amber Sunset',
    bgStart: '#3b1128',
    bgEnd: '#7c2d12',
    accent: '#f59e0b',
    secondary: '#fb7185',
    surface: 'rgba(30, 14, 26, 0.74)',
    text: '#fffbeb',
    mutedText: '#fde68a',
  },
  {
    id: 'ocean-cyan',
    label: 'Ocean Blue',
    bgStart: '#041f3b',
    bgEnd: '#0e4d64',
    accent: '#22d3ee',
    secondary: '#818cf8',
    surface: 'rgba(6, 30, 56, 0.78)',
    text: '#ecfeff',
    mutedText: '#a5f3fc',
  },
  {
    id: 'warm-paper',
    label: 'Cream Storybook',
    bgStart: '#fef3c7',
    bgEnd: '#dbeafe',
    accent: '#2563eb',
    secondary: '#ea580c',
    surface: 'rgba(255, 255, 255, 0.86)',
    text: '#0f172a',
    mutedText: '#334155',
  },
  {
    id: 'royal-violet',
    label: 'Cosmic Violet',
    bgStart: '#120b2e',
    bgEnd: '#2e1065',
    accent: '#c084fc',
    secondary: '#38bdf8',
    surface: 'rgba(20, 12, 46, 0.78)',
    text: '#faf5ff',
    mutedText: '#e9d5ff',
  },
];

export function getPaletteById(id: string): ColorPalette {
  return STUDIO_PALETTES.find((p) => p.id === id) ?? STUDIO_PALETTES[0];
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0 || 123456789;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function detectVisualTopic(prompt: string): VisualTopic {
  const lower = prompt.toLowerCase();
  if (/angkasa|planet|bulan|bintang|roket|galaksi|space|galaxy|astronaut|mars|solar/.test(lower)) {
    return 'space';
  }
  if (/laut|samudra|ikan|karang|ombak|air|ocean|sea|whale|marine|coral/.test(lower)) {
    return 'ocean';
  }
  if (/fotosintesis|hutan|pohon|gunung|bunga|tumbuhan|alam|nature|forest|plant|leaf|mountain|earth/.test(lower)) {
    return 'nature';
  }
  if (/atom|kimia|biologi|dna|sel|eksperimen|lab|sains|fisika|science|molecule|chemistry|physics/.test(lower)) {
    return 'science';
  }
  if (/matematika|rumus|geometri|aljabar|grafik|angka|math|equation|triangle|calculus|chart/.test(lower)) {
    return 'math';
  }
  if (/karakter|maskot|kucing|anak|tokoh|character|mascot|hero|cute|avatar/.test(lower)) {
    return 'character';
  }
  if (/kode|komputer|robot|ai|teknologi|jaringan|code|tech|circuit|digital|data/.test(lower)) {
    return 'tech';
  }
  if (/sejarah|candi|peta|kerajaan|budaya|history|castle|ancient|museum|map/.test(lower)) {
    return 'history';
  }
  if (/cerita|dongeng|buku cerita|petualangan|story|fairy|adventure|storybook/.test(lower)) {
    return 'story';
  }
  return 'education';
}

export function recommendPaletteForTopic(topic: VisualTopic): string {
  switch (topic) {
    case 'space':
      return 'royal-violet';
    case 'nature':
      return 'emerald-bio';
    case 'ocean':
      return 'ocean-cyan';
    case 'story':
      return 'warm-paper';
    case 'history':
      return 'sunset-poster';
    case 'character':
      return 'sunset-poster';
    default:
      return 'midnight-edu';
  }
}

export function extractTitleAndSubtitle(
  prompt: string,
  fallbackTitle: string,
): { title: string; subtitle: string } {
  const cleaned = prompt.trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return { title: fallbackTitle, subtitle: '' };
  }
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (sentences.length >= 2) {
    return {
      title: sentences[0].slice(0, 68),
      subtitle: sentences.slice(1).join(' ').slice(0, 140),
    };
  }
  const words = cleaned.split(' ');
  if (words.length <= 7) {
    return { title: cleaned.slice(0, 68), subtitle: '' };
  }
  return {
    title: words.slice(0, 6).join(' ').slice(0, 68),
    subtitle: words.slice(6).join(' ').slice(0, 140),
  };
}

export function getImageCanvasDimensions(
  ratio: StudioAspectRatio,
): { width: number; height: number } {
  switch (ratio) {
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '4:3':
      return { width: 1024, height: 768 };
    case '3:4':
      return { width: 768, height: 1024 };
    case '1:1':
    default:
      return { width: 1024, height: 1024 };
  }
}

export function getVideoCanvasDimensions(
  ratio: VideoAspectRatio,
): { width: number; height: number } {
  switch (ratio) {
    case '9:16':
      return { width: 720, height: 1280 };
    case '1:1':
      return { width: 720, height: 720 };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function parseScriptToScenes(
  script: string,
  defaultDurationSec = 4,
): VideoScene[] {
  const safeDuration = Math.min(15, Math.max(2, Math.round(defaultDurationSec)));
  const rawBlocks = script
    .split(/\n{2,}|(?:\n(?=(?:scene|adegan|slide)\s*\d+\s*[:.-]?))/i)
    .map((b) => b.trim())
    .filter(Boolean);

  const blocks =
    rawBlocks.length > 0
      ? rawBlocks
      : script
          .split(/\n+/)
          .map((l) => l.trim())
          .filter(Boolean);

  if (blocks.length === 0) return [];

  const transitions: VideoTransitionType[] = ['fade', 'slide-left', 'zoom'];

  return blocks.slice(0, 12).map((block, index) => {
    const cleanedBlock = block.replace(/^(?:scene|adegan|slide)\s*\d+\s*[:.-]?\s*/i, '');
    const lines = cleanedBlock
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    let title = lines[0] ?? `Scene ${index + 1}`;
    let subtitle = lines.slice(1).join(' ');

    if (!subtitle) {
      const splitColon = title.split(/:\s+/);
      if (splitColon.length >= 2) {
        title = splitColon[0].trim();
        subtitle = splitColon.slice(1).join(': ').trim();
      } else {
        const extracted = extractTitleAndSubtitle(title, `Scene ${index + 1}`);
        title = extracted.title;
        subtitle = extracted.subtitle;
      }
    }

    const topic = detectVisualTopic(`${title} ${subtitle}`);
    const paletteId = recommendPaletteForTopic(topic);

    return {
      id: `scene-${Date.now()}-${index}`,
      title: title.slice(0, 72),
      subtitle: subtitle.slice(0, 220),
      durationSec: safeDuration,
      paletteId,
      transition: transitions[index % transitions.length],
      motif: 'auto',
    };
  });
}

export function getTotalVideoDuration(scenes: VideoScene[]): number {
  return scenes.reduce((sum, s) => sum + Math.max(1, s.durationSec), 0);
}

export interface ActiveSceneInfo {
  index: number;
  scene: VideoScene;
  localTime: number;
  progress: number;
}

export function findActiveScene(
  scenes: VideoScene[],
  elapsedSec: number,
): ActiveSceneInfo | null {
  if (scenes.length === 0) return null;
  const clamped = Math.max(0, elapsedSec);
  let cursor = 0;
  for (let i = 0; i < scenes.length; i += 1) {
    const dur = Math.max(1, scenes[i].durationSec);
    if (clamped < cursor + dur || i === scenes.length - 1) {
      const localTime = Math.min(dur, Math.max(0, clamped - cursor));
      return {
        index: i,
        scene: scenes[i],
        localTime,
        progress: dur > 0 ? Math.min(1, localTime / dur) : 1,
      };
    }
    cursor += dur;
  }
  return null;
}

export function pickSupportedVideoFormat(
  isTypeSupported: (mime: string) => boolean,
): { mimeType: string; extension: 'webm' | 'mp4'; label: string } | null {
  const candidates: Array<{ mimeType: string; extension: 'webm' | 'mp4'; label: string }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm', label: 'WebM (VP9 + Opus)' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm', label: 'WebM (VP8 + Opus)' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm', label: 'WebM (VP9)' },
    { mimeType: 'video/webm;codecs=vp8', extension: 'webm', label: 'WebM (VP8)' },
    { mimeType: 'video/webm', extension: 'webm', label: 'WebM' },
    { mimeType: 'video/mp4', extension: 'mp4', label: 'MP4 (Native)' },
  ];
  for (const c of candidates) {
    try {
      if (isTypeSupported(c.mimeType)) return c;
    } catch {
      // Ignore browser quirks
    }
  }
  return null;
}

export function supportsNativeMp4(
  isTypeSupported: (mime: string) => boolean,
): boolean {
  try {
    return isTypeSupported('video/mp4;codecs=avc1') || isTypeSupported('video/mp4');
  } catch {
    return false;
  }
}

export function wrapCanvasLines(
  text: string,
  maxCharsPerLine: number,
  maxLines: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }

  const consumedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const remainingWords = words.slice(consumedWords);
  if (remainingWords.length > 0 && lines.length < maxLines) {
    let tail = remainingWords.join(' ');
    if (tail.length > maxCharsPerLine + 2) {
      tail = `${tail.slice(0, Math.max(4, maxCharsPerLine - 1)).trimEnd()}…`;
    }
    lines.push(tail);
  }
  return lines;
}
