import {
  createSeededRandom,
  escapeXml,
  getImageCanvasDimensions,
  getPaletteById,
  hashString,
  wrapCanvasLines,
  type ColorPalette,
  type ImageStylePreset,
  type StudioAspectRatio,
  type VisualTopic,
} from './studioLogic';

export interface ImageComposeOptions {
  prompt: string;
  title: string;
  subtitle: string;
  badge: string;
  topic: VisualTopic;
  style: ImageStylePreset;
  aspectRatio: StudioAspectRatio;
  paletteId: string;
  customBgColor?: string;
  customAccentColor?: string;
  textAlign: 'left' | 'center' | 'right';
  fontScale: number; // 0.8 to 1.35
  showDecorations: boolean;
  showFrame: boolean;
  overlayOpacity: number; // 0 to 0.85
  seed: number;
  backgroundImage?: HTMLImageElement | null;
}

function resolvePalette(opts: ImageComposeOptions): ColorPalette {
  const base = getPaletteById(opts.paletteId);
  return {
    ...base,
    bgStart: opts.customBgColor || base.bgStart,
    accent: opts.customAccentColor || base.accent,
  };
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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
) {
  const imgRatio = img.width / img.height;
  const canvasRatio = width / height;
  let drawW = width;
  let drawH = height;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawW = height * imgRatio;
    offsetX = (width - drawW) / 2;
  } else {
    drawH = width / imgRatio;
    offsetY = (height - drawH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawTopicIllustration(
  ctx: CanvasRenderingContext2D,
  topic: VisualTopic,
  cx: number,
  cy: number,
  scale: number,
  palette: ColorPalette,
  rand: () => number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft back halo
  const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 165);
  halo.addColorStop(0, `${palette.accent}55`);
  halo.addColorStop(0.55, `${palette.secondary}28`);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 165, 0, Math.PI * 2);
  ctx.fill();

  switch (topic) {
    case 'space': {
      // Planet + Saturn ring + stars
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.ellipse(0, 8, 125, 32, -0.22, 0, Math.PI * 2);
      ctx.stroke();

      const planetGrad = ctx.createLinearGradient(-70, -70, 70, 70);
      planetGrad.addColorStop(0, palette.accent);
      planetGrad.addColorStop(1, palette.secondary);
      ctx.fillStyle = planetGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.fill();

      // Moon
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(92, -64, 18, 0, Math.PI * 2);
      ctx.fill();

      // Sparkle stars
      for (let i = 0; i < 8; i += 1) {
        const sx = (rand() - 0.5) * 260;
        const sy = (rand() - 0.5) * 210;
        if (Math.hypot(sx, sy) < 95) continue;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : palette.secondary;
        ctx.beginPath();
        ctx.arc(sx, sy, 3 + rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'science': {
      // Atom orbits + core
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 6;
      for (const rot of [0, Math.PI / 3, -Math.PI / 3]) {
        ctx.save();
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 118, 42, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = palette.secondary;
        ctx.beginPath();
        ctx.arc(118, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = palette.secondary;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'nature': {
      // Sun, layered hills, stylized leaf
      ctx.fillStyle = palette.secondary;
      ctx.beginPath();
      ctx.arc(62, -68, 38, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `${palette.accent}cc`;
      ctx.beginPath();
      ctx.moveTo(-130, 88);
      ctx.lineTo(-42, -32);
      ctx.lineTo(48, 88);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.moveTo(-25, 88);
      ctx.lineTo(52, -16);
      ctx.lineTo(132, 88);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.ellipse(-66, -54, 34, 15, 0, 0, Math.PI * 2);
      ctx.ellipse(-42, -64, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'ocean': {
      // Layered waves & rising bubbles
      ctx.fillStyle = `${palette.accent}80`;
      for (let w = 0; w < 3; w += 1) {
        const yOff = -10 + w * 38;
        ctx.fillStyle = w === 0 ? `${palette.secondary}99` : w === 1 ? `${palette.accent}cc` : palette.accent;
        ctx.beginPath();
        ctx.moveTo(-135, yOff);
        for (let x = -135; x <= 135; x += 45) {
          ctx.quadraticCurveTo(x + 22, yOff - 26, x + 45, yOff);
        }
        ctx.lineTo(135, 115);
        ctx.lineTo(-135, 115);
        ctx.closePath();
        ctx.fill();
      }
      for (let b = 0; b < 6; b += 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-85 + b * 34, -48 - (b % 3) * 18, 6 + (b % 3) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'math': {
      // Bar chart + geometric triangle + compass circle
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -10, 92, 0, Math.PI * 2);
      ctx.stroke();

      const bars = [48, 86, 68, 118];
      bars.forEach((h, i) => {
        ctx.fillStyle = i % 2 === 0 ? palette.accent : palette.secondary;
        drawRoundedRect(ctx, -78 + i * 42, 74 - h, 28, h, 8);
        ctx.fill();
      });

      ctx.strokeStyle = palette.text;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-90, 82);
      ctx.lineTo(95, 82);
      ctx.stroke();
      break;
    }

    case 'tech': {
      // Chip & circuit traces
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 6;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-115, i * 26);
        ctx.lineTo(115, i * 26);
        ctx.moveTo(i * 26, -115);
        ctx.lineTo(i * 26, 115);
        ctx.stroke();
      }
      ctx.fillStyle = palette.bgEnd;
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 7;
      drawRoundedRect(ctx, -64, -64, 128, 128, 22);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.accent;
      drawRoundedRect(ctx, -28, -28, 56, 56, 12);
      ctx.fill();
      break;
    }

    case 'character': {
      // Friendly mascot head
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(-62, -62, 28, 0, Math.PI * 2);
      ctx.arc(62, -62, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = palette.secondary;
      drawRoundedRect(ctx, -84, -68, 168, 146, 64);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-32, -8, 12, 0, Math.PI * 2);
      ctx.arc(32, -8, 12, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-35, -12, 4, 0, Math.PI * 2);
      ctx.arc(29, -12, 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 14, 24, 0.2, Math.PI - 0.2);
      ctx.stroke();
      break;
    }

    case 'history': {
      // Classical temple columns
      ctx.fillStyle = palette.secondary;
      ctx.beginPath();
      ctx.moveTo(-110, -40);
      ctx.lineTo(0, -108);
      ctx.lineTo(110, -40);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palette.accent;
      for (const x of [-76, -26, 26, 76]) {
        drawRoundedRect(ctx, x - 12, -32, 24, 98, 6);
        ctx.fill();
      }
      ctx.fillStyle = palette.text;
      drawRoundedRect(ctx, -118, 68, 236, 22, 6);
      ctx.fill();
      break;
    }

    case 'story': {
      // Open storybook + rising sparkle
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 6;
      drawRoundedRect(ctx, -106, -34, 102, 118, 14);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, 4, -34, 102, 118, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = palette.secondary;
      ctx.beginPath();
      ctx.arc(0, -78, 26, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'education':
    default: {
      // Graduation cap + glowing book base
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.moveTo(0, -92);
      ctx.lineTo(118, -36);
      ctx.lineTo(0, 20);
      ctx.lineTo(-118, -36);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = palette.secondary;
      drawRoundedRect(ctx, -56, 8, 112, 42, 10);
      ctx.fill();

      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(86, -24);
      ctx.lineTo(86, 48);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(86, 56, 12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export function renderImageToCanvas(
  canvas: HTMLCanvasElement,
  opts: ImageComposeOptions,
): void {
  const { width, height } = getImageCanvasDimensions(opts.aspectRatio);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palette = resolvePalette(opts);
  const rand = createSeededRandom(hashString(`${opts.prompt}|${opts.seed}|${opts.topic}`));

  // 1. Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 2. Optional uploaded reference / background image
  if (opts.backgroundImage && opts.backgroundImage.complete && opts.backgroundImage.naturalWidth > 0) {
    ctx.save();
    drawCoverImage(ctx, opts.backgroundImage, width, height);
    ctx.restore();

    ctx.fillStyle = `rgba(6, 11, 24, ${Math.min(0.85, Math.max(0, opts.overlayOpacity))})`;
    ctx.fillRect(0, 0, width, height);
  } else if (opts.showDecorations) {
    // Soft abstract glow blobs
    for (let i = 0; i < 3; i += 1) {
      const bx = rand() * width;
      const by = rand() * height;
      const br = Math.min(width, height) * (0.35 + rand() * 0.25);
      const blob = ctx.createRadialGradient(bx, by, 10, bx, by, br);
      blob.addColorStop(0, i % 2 === 0 ? `${palette.accent}42` : `${palette.secondary}35`);
      blob.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = blob;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle geometric dot grid
    const spacing = 48;
    ctx.fillStyle = palette.id === 'warm-paper' ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.07)';
    for (let y = spacing; y < height; y += spacing) {
      for (let x = spacing; x < width; x += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 3. Outer style frame
  const pad = Math.round(Math.min(width, height) * 0.06);
  if (opts.showFrame) {
    ctx.save();
    ctx.strokeStyle = palette.id === 'warm-paper' ? 'rgba(37,99,235,0.35)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 32);
    ctx.stroke();
    ctx.restore();
  }

  const isWide = width > height;
  const isTall = height > width;

  // 4. Centerpiece illustration (only when no custom background photo OR explicitly desired via decorations)
  if (!opts.backgroundImage || opts.showDecorations) {
    const illoScale = Math.min(width, height) / (isWide ? 740 : 880);
    const illoX = isWide ? width * 0.74 : width * 0.5;
    const illoY = isWide ? height * 0.5 : isTall ? height * 0.3 : height * 0.32;
    drawTopicIllustration(
      ctx,
      opts.topic,
      illoX,
      illoY,
      opts.backgroundImage ? illoScale * 0.65 : illoScale,
      palette,
      rand,
    );
  }

  // 5. Text block card for crisp readability
  const textZoneX = isWide ? pad * 1.45 : pad * 1.35;
  const textZoneW = isWide ? width * 0.48 : width - pad * 2.7;
  const cardPad = Math.round(Math.min(width, height) * 0.04);

  const fontScale = Math.min(1.35, Math.max(0.8, opts.fontScale));
  const titleSize = Math.round((isWide ? 50 : 54) * fontScale);
  const subtitleSize = Math.round((isWide ? 24 : 26) * fontScale);

  const titleLines = wrapCanvasLines(opts.title || 'EduZone AI Studio', isWide ? 22 : 24, 3);
  const subLines = opts.subtitle
    ? wrapCanvasLines(opts.subtitle, isWide ? 36 : 38, 4)
    : [];

  const badgeH = opts.badge.trim() ? 42 : 0;
  const titleH = titleLines.length * (titleSize * 1.18);
  const subH = subLines.length > 0 ? 18 + subLines.length * (subtitleSize * 1.35) : 0;
  const totalTextH = badgeH + (badgeH ? 20 : 0) + titleH + subH;

  let blockY = isWide
    ? (height - totalTextH) / 2
    : isTall
      ? height * 0.56
      : height * 0.58;

  if (blockY + totalTextH + cardPad > height - pad * 1.2) {
    blockY = height - pad * 1.2 - totalTextH - cardPad;
  }

  if (opts.style === 'poster' || opts.style === 'infographic' || opts.backgroundImage) {
    ctx.save();
    ctx.fillStyle = palette.surface;
    drawRoundedRect(
      ctx,
      textZoneX - cardPad * 0.65,
      blockY - cardPad * 0.65,
      textZoneW + cardPad * 1.3,
      totalTextH + cardPad * 1.3,
      28,
    );
    ctx.fill();
    ctx.strokeStyle = `${palette.accent}66`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  const alignX =
    opts.textAlign === 'center'
      ? textZoneX + textZoneW / 2
      : opts.textAlign === 'right'
        ? textZoneX + textZoneW
        : textZoneX;

  ctx.textAlign = opts.textAlign;
  ctx.textBaseline = 'top';

  // Badge pill
  let cursorY = blockY;
  if (opts.badge.trim()) {
    ctx.font = `700 20px Inter, system-ui, sans-serif`;
    const badgeText = opts.badge.trim().toUpperCase().slice(0, 26);
    const bw = Math.min(textZoneW, ctx.measureText(badgeText).width + 34);
    const bx =
      opts.textAlign === 'center'
        ? alignX - bw / 2
        : opts.textAlign === 'right'
          ? alignX - bw
          : alignX;

    ctx.fillStyle = palette.accent;
    drawRoundedRect(ctx, bx, cursorY, bw, 40, 20);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, bx + bw / 2, cursorY + 10);
    ctx.textAlign = opts.textAlign;
    cursorY += 62;
  }

  // Headline title
  ctx.fillStyle = palette.text;
  ctx.font = `800 ${titleSize}px Inter, system-ui, sans-serif`;
  for (const line of titleLines) {
    ctx.fillText(line, alignX, cursorY, textZoneW);
    cursorY += titleSize * 1.18;
  }

  // Subtitle
  if (subLines.length > 0) {
    cursorY += 18;
    ctx.fillStyle = palette.mutedText;
    ctx.font = `500 ${subtitleSize}px Inter, system-ui, sans-serif`;
    for (const line of subLines) {
      ctx.fillText(line, alignX, cursorY, textZoneW);
      cursorY += subtitleSize * 1.35;
    }
  }

  // Subtle footer watermark
  ctx.save();
  ctx.font = '600 18px Inter, system-ui, sans-serif';
  ctx.fillStyle = palette.id === 'warm-paper' ? 'rgba(15,23,42,0.45)' : 'rgba(255,255,255,0.48)';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('EduZone AI · Free Studio', width - pad - 24, height - pad - 18);
  ctx.restore();
}

export function buildSvgMarkup(opts: ImageComposeOptions): string {
  const { width, height } = getImageCanvasDimensions(opts.aspectRatio);
  const palette = resolvePalette(opts);
  const titleLines = wrapCanvasLines(opts.title || 'EduZone AI Studio', 24, 3);
  const subLines = opts.subtitle ? wrapCanvasLines(opts.subtitle, 36, 4) : [];

  const titleStartY = Math.round(height * 0.56);
  const titleSvg = titleLines
    .map(
      (line, idx) =>
        `<text x="90" y="${titleStartY + idx * 62}" fill="${palette.text}" font-family="Inter, system-ui, sans-serif" font-size="50" font-weight="800">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const subStartY = titleStartY + titleLines.length * 62 + 18;
  const subSvg = subLines
    .map(
      (line, idx) =>
        `<text x="90" y="${subStartY + idx * 34}" fill="${palette.mutedText}" font-family="Inter, system-ui, sans-serif" font-size="24" font-weight="500">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const badgeSvg = opts.badge.trim()
    ? `<rect x="90" y="${titleStartY - 102}" width="240" height="42" rx="21" fill="${palette.accent}"/>
  <text x="210" y="${titleStartY - 74}" text-anchor="middle" fill="#ffffff" font-family="Inter, system-ui, sans-serif" font-size="18" font-weight="700">${escapeXml(opts.badge.trim().toUpperCase().slice(0, 22))}</text>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bgStart}"/>
      <stop offset="100%" stop-color="${palette.bgEnd}"/>
    </linearGradient>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <circle cx="${Math.round(width * 0.78)}" cy="${Math.round(height * 0.28)}" r="${Math.round(Math.min(width, height) * 0.22)}" fill="${palette.accent}" opacity="0.28"/>
  <circle cx="${Math.round(width * 0.22)}" cy="${Math.round(height * 0.82)}" r="${Math.round(Math.min(width, height) * 0.26)}" fill="${palette.secondary}" opacity="0.22"/>
  ${opts.showFrame ? `<rect x="48" y="48" width="${width - 96}" height="${height - 96}" rx="32" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="3"/>` : ''}
  ${badgeSvg}
  ${titleSvg}
  ${subSvg}
  <text x="${width - 72}" y="${height - 64}" text-anchor="end" fill="${palette.mutedText}" opacity="0.6" font-family="Inter, system-ui, sans-serif" font-size="18" font-weight="600">EduZone AI · Free Studio</text>
</svg>`;
}
