import {
  findActiveScene,
  getPaletteById,
  getTotalVideoDuration,
  getVideoCanvasDimensions,
  pickSupportedVideoFormat,
  wrapCanvasLines,
  type VideoAspectRatio,
  type VideoScene,
} from './studioLogic';

export interface VideoRenderOptions {
  scenes: VideoScene[];
  aspectRatio: VideoAspectRatio;
  showProgressBar: boolean;
  fps?: number;
  audioFile?: File | null;
  onProgress?: (info: { percent: number; sceneIndex: number; sceneTitle: string }) => void;
  signal?: AbortSignal;
}

export interface RenderedVideoResult {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'webm' | 'mp4';
  formatLabel: string;
  durationSec: number;
  sizeBytes: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverKenBurns(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  progress: number,
) {
  const zoom = 1 + progress * 0.08;
  const imgRatio = img.width / img.height;
  const canvasRatio = width / height;
  let baseW = width;
  let baseH = height;
  if (imgRatio > canvasRatio) {
    baseW = height * imgRatio;
  } else {
    baseH = width / imgRatio;
  }
  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const offsetX = (width - drawW) / 2;
  const offsetY = (height - drawH) / 2;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

export function drawVideoFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scenes: VideoScene[],
  elapsedSec: number,
  imageCache: Map<string, HTMLImageElement>,
  showProgressBar: boolean,
): void {
  const totalDur = Math.max(1, getTotalVideoDuration(scenes));
  const active = findActiveScene(scenes, elapsedSec);
  if (!active) {
    ctx.fillStyle = '#080f1f';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  const { scene, index, localTime, progress } = active;
  const palette = getPaletteById(scene.paletteId);
  const fadeDur = Math.min(0.45, scene.durationSec * 0.25);

  const enterT = index === 0 ? 1 : Math.min(1, localTime / fadeDur);
  const exitT = index === scenes.length - 1 ? 1 : Math.min(1, (scene.durationSec - localTime) / fadeDur);
  const alpha = scene.transition === 'fade' ? Math.min(enterT, exitT) : 1;

  // Base background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();

  // Apply transition transform
  if (scene.transition === 'slide-left') {
    const slideOffset = (1 - enterT) * width * 0.22;
    ctx.translate(slideOffset, 0);
  } else if (scene.transition === 'zoom') {
    const z = 0.94 + enterT * 0.06;
    ctx.translate(width / 2, height / 2);
    ctx.scale(z, z);
    ctx.translate(-width / 2, -height / 2);
  }

  // Background image slideshow (if user uploaded an image for this scene)
  const cachedImg = scene.imageDataUrl ? imageCache.get(scene.imageDataUrl) : undefined;
  if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
    drawCoverKenBurns(ctx, cachedImg, width, height, progress);
    ctx.fillStyle = 'rgba(6, 11, 24, 0.56)';
    ctx.fillRect(0, 0, width, height);
  }

  // Animated decorative motifs
  const motif = scene.motif;
  if (motif !== 'minimal') {
    for (let i = 0; i < 6; i += 1) {
      const phase = elapsedSec * (0.45 + i * 0.12) + i * 1.4;
      const mx = width * (0.14 + (i * 0.16) % 0.8) + Math.sin(phase) * 32;
      const my = height * (0.18 + ((i * 0.23) % 0.65)) + Math.cos(phase * 0.8) * 26;
      const radius = 18 + (i % 3) * 22;

      ctx.save();
      ctx.globalAlpha = 0.22 * alpha;
      ctx.fillStyle = i % 2 === 0 ? palette.accent : palette.secondary;
      if (motif === 'geometry') {
        ctx.translate(mx, my);
        ctx.rotate(phase * 0.5);
        drawRoundedRect(ctx, -radius, -radius, radius * 2, radius * 2, 10);
        ctx.fill();
      } else if (motif === 'waves') {
        ctx.beginPath();
        ctx.ellipse(mx, height * 0.88 + Math.sin(phase) * 14, width * 0.28, 70, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(mx, my, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Scene number badge + Typography card
  const isWide = width > height;
  const padX = Math.round(width * 0.08);
  const contentW = width - padX * 2;
  const titleSize = isWide ? 56 : 50;
  const subSize = isWide ? 28 : 26;

  const titleLines = wrapCanvasLines(scene.title || `Scene ${index + 1}`, isWide ? 28 : 20, 2);
  const subLines = scene.subtitle
    ? wrapCanvasLines(scene.subtitle, isWide ? 48 : 30, 4)
    : [];

  const titleBlockH = titleLines.length * titleSize * 1.18;
  const subBlockH = subLines.length > 0 ? 24 + subLines.length * subSize * 1.35 : 0;
  const totalBlockH = 54 + titleBlockH + subBlockH;
  const startY = Math.round((height - totalBlockH) / 2);

  ctx.globalAlpha = alpha;

  // Frosted text backing panel
  ctx.fillStyle = palette.surface;
  drawRoundedRect(ctx, padX - 28, startY - 26, contentW + 56, totalBlockH + 56, 28);
  ctx.fill();
  ctx.strokeStyle = `${palette.accent}66`;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Badge
  const badgeText = `SCENE ${index + 1} / ${scenes.length}`;
  ctx.font = '700 20px Inter, system-ui, sans-serif';
  const badgeW = ctx.measureText(badgeText).width + 34;
  const badgeX = width / 2 - badgeW / 2;
  ctx.fillStyle = palette.accent;
  drawRoundedRect(ctx, badgeX, startY, badgeW, 38, 19);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, width / 2, startY + 20);

  // Title
  let y = startY + 62;
  ctx.fillStyle = palette.text;
  ctx.font = `800 ${titleSize}px Inter, system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  for (const line of titleLines) {
    ctx.fillText(line, width / 2, y, contentW);
    y += titleSize * 1.18;
  }

  // Subtitle
  if (subLines.length > 0) {
    y += 22;
    ctx.fillStyle = palette.mutedText;
    ctx.font = `500 ${subSize}px Inter, system-ui, sans-serif`;
    for (const line of subLines) {
      ctx.fillText(line, width / 2, y, contentW);
      y += subSize * 1.35;
    }
  }

  ctx.restore();

  // Bottom progress bar & EduZone AI brand stamp
  if (showProgressBar) {
    const overallProgress = Math.min(1, elapsedSec / totalDur);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, height - 10, width, 10);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(0, height - 10, width * overallProgress, 10);
  }

  ctx.save();
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'right';
  ctx.fillText('EduZone AI · Free Video Studio', width - 28, height - 28);
  ctx.restore();
}

export async function preloadSceneImages(
  scenes: VideoScene[],
): Promise<Map<string, HTMLImageElement>> {
  const cache = new Map<string, HTMLImageElement>();
  const uniqueUrls = Array.from(
    new Set(scenes.map((s) => s.imageDataUrl).filter((u): u is string => Boolean(u))),
  );
  await Promise.all(
    uniqueUrls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            cache.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
  return cache;
}

export async function renderScenesToVideo(
  opts: VideoRenderOptions,
): Promise<RenderedVideoResult> {
  if (opts.scenes.length === 0) {
    throw new Error('Add at least one scene before rendering.');
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }

  const format = pickSupportedVideoFormat((mime) => MediaRecorder.isTypeSupported(mime));
  if (!format) {
    throw new Error('No compatible video recording codec (WebM/MP4) is supported in this browser.');
  }

  const fps = opts.fps ?? 30;
  const { width, height } = getVideoCanvasDimensions(opts.aspectRatio);
  const totalDurSec = getTotalVideoDuration(opts.scenes);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is not available.');
  }

  const imageCache = await preloadSceneImages(opts.scenes);

  const canvasStream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

  if (opts.audioFile) {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AudioCtx();
      const arrayBuf = await opts.audioFile.arrayBuffer();
      const decoded = await audioCtx.decodeAudioData(arrayBuf.slice(0));
      const dest = audioCtx.createMediaStreamDestination();
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.connect(dest);
      tracks.push(...dest.stream.getAudioTracks());
    } catch {
      if (audioCtx) {
        await audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      // Proceed silently with video-only if audio decode fails
    }
  }

  const combinedStream = new MediaStream(tracks);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType: format.mimeType,
    videoBitsPerSecond: 2_500_000,
  });

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  const stopPromise = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: format.mimeType.split(';')[0] || 'video/webm' });
      resolve(blob);
    };
    recorder.onerror = () => {
      reject(new Error('Video encoder encountered an error during rendering.'));
    };
  });

  // Render first frame before starting recorder
  drawVideoFrame(ctx, width, height, opts.scenes, 0, imageCache, opts.showProgressBar);

  if (audioSource && audioCtx) {
    await audioCtx.resume().catch(() => {});
    audioSource.start(0);
  }
  recorder.start(250);

  const startMs = performance.now();
  await new Promise<void>((resolve, reject) => {
    let rafId = 0;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (audioSource) {
        try {
          audioSource.stop();
        } catch {
          // Already stopped
        }
      }
    };

    const tick = () => {
      if (opts.signal?.aborted) {
        cleanup();
        try {
          recorder.stop();
        } catch {
          // Already stopped
        }
        reject(new Error('Rendering cancelled.'));
        return;
      }

      const elapsedSec = (performance.now() - startMs) / 1000;
      drawVideoFrame(
        ctx,
        width,
        height,
        opts.scenes,
        Math.min(elapsedSec, totalDurSec),
        imageCache,
        opts.showProgressBar,
      );

      const active = findActiveScene(opts.scenes, elapsedSec);
      if (opts.onProgress && active) {
        opts.onProgress({
          percent: Math.min(100, Math.round((elapsedSec / totalDurSec) * 100)),
          sceneIndex: active.index,
          sceneTitle: active.scene.title,
        });
      }

      if (elapsedSec >= totalDurSec) {
        cleanup();
        resolve();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });

  if (recorder.state !== 'inactive') {
    recorder.stop();
  }

  const blob = await stopPromise;
  canvasStream.getTracks().forEach((t) => t.stop());
  if (audioCtx) {
    await audioCtx.close().catch(() => {});
  }

  return {
    blob,
    url: URL.createObjectURL(blob),
    mimeType: blob.type || format.mimeType,
    extension: format.extension,
    formatLabel: format.label,
    durationSec: totalDurSec,
    sizeBytes: blob.size,
  };
}
