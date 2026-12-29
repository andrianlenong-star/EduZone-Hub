import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  getFreeFirstPolicy,
  getPublicAIConfig,
  isPaidChatModel,
} from './server/config.ts';
import { isGeminiConfigured, normalizeAIError } from './server/geminiClient.ts';
import { providers } from './server/providers/index.ts';
import {
  chatRequestSchema,
  checkRateLimit,
  documentRequestSchema,
  imageRequestSchema,
  stripDataUrlPrefix,
  transcribeRequestSchema,
  ttsRequestSchema,
  validateAudioUpload,
  validateDocumentUpload,
  validateImageUpload,
  videoRequestSchema,
} from './server/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();

// Reverse proxy awareness & clean security headers
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Generous JSON limit for validated base64 image/PDF/audio uploads
app.use(express.json({ limit: '28mb' }));

function getClientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function guardRoute(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.path}:${getClientKey(req)}`;
    if (!checkRateLimit(key, maxRequests, windowMs)) {
      res.status(429).json({
        code: 'TOO_MANY_REQUESTS',
        error: 'Too many requests in a short period. Please wait a moment and try again.',
      });
      return;
    }
    next();
  };
}

// ---------- Public Configuration (NEVER returns API key) ----------
app.get('/api/ai/config', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getPublicAIConfig());
});

// ---------- Chat Streaming (SSE) ----------
app.post('/api/ai/chat', guardRoute(40, 60_000), async (req, res) => {
  const parsed = chatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Invalid chat request payload.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const policy = getFreeFirstPolicy();
  if (!policy.allowPaidChatModels && isPaidChatModel(parsed.data.model)) {
    res.status(403).json({
      code: 'BILLING_APPROVAL_REQUIRED',
      error: `Model "${parsed.data.model}" is disabled under the FREE-FIRST policy.`,
      hint: 'Switch to a free-tier model (gemini-3.5-flash-lite or gemini-helium), or explicitly set EDUZONE_ALLOW_PAID_CHAT=true after approving billing.',
    });
    return;
  }

  // Validate any uploaded attachments server-side
  for (const msg of parsed.data.messages) {
    for (const att of msg.attachments ?? []) {
      att.data = stripDataUrlPrefix(att.data);
      if (att.kind === 'image') {
        const err = validateImageUpload(att.mimeType, att.data);
        if (err) {
          res.status(400).json({ code: 'INVALID_ATTACHMENT', error: err });
          return;
        }
      } else if (att.kind === 'document' && att.mimeType === 'application/pdf') {
        const err = validateDocumentUpload(att.mimeType, att.data);
        if (err) {
          res.status(400).json({ code: 'INVALID_ATTACHMENT', error: err });
          return;
        }
      }
    }
  }

  if (!isGeminiConfigured()) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      error: 'Server API credentials are not configured.',
      hint: 'Set GEMINI_API_KEY in your server environment variables and restart.',
    });
    return;
  }

  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  res.on('close', handleClose);

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const sendEvent = (event: string, data: unknown) => {
    if (res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepalive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15_000);

  try {
    const result = await providers.chat.streamChat(
      {
        messages: parsed.data.messages,
        model: parsed.data.model,
        systemInstruction: parsed.data.systemInstruction,
        thinkingLevel: parsed.data.thinkingLevel,
        language: parsed.data.language,
        signal: abortController.signal,
      },
      (delta) => {
        sendEvent('delta', { text: delta });
      },
    );

    sendEvent('done', { model: result.model, completed: !abortController.signal.aborted });
  } catch (err) {
    if (!abortController.signal.aborted) {
      const normalized = normalizeAIError(err);
      sendEvent('error', normalized);
    } else {
      sendEvent('done', { completed: false, aborted: true });
    }
  } finally {
    clearInterval(keepalive);
    res.off('close', handleClose);
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// ---------- Image Generation & Editing ----------
app.post('/api/ai/image', guardRoute(15, 60_000), async (req, res) => {
  if (!getFreeFirstPolicy().allowImageGeneration) {
    res.status(403).json({
      code: 'BILLING_APPROVAL_REQUIRED',
      error: 'Gemini Image Studio is disabled under the FREE-FIRST policy.',
      hint: 'No paid image generation API was called. Set EDUZONE_ALLOW_PAID_IMAGE=true only after explicitly approving billing.',
    });
    return;
  }

  const parsed = imageRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Invalid image generation request.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const refImage = parsed.data.referenceImage
    ? {
        mimeType: parsed.data.referenceImage.mimeType,
        data: stripDataUrlPrefix(parsed.data.referenceImage.data),
      }
    : undefined;

  if (refImage) {
    const err = validateImageUpload(refImage.mimeType, refImage.data);
    if (err) {
      res.status(400).json({ code: 'INVALID_IMAGE', error: err });
      return;
    }
  }

  try {
    const result = await providers.image.generateImages({
      ...parsed.data,
      referenceImage: refImage,
    });
    res.json(result);
  } catch (err) {
    const normalized = normalizeAIError(err);
    res.status(normalized.status).json(normalized);
  }
});

// ---------- Video Generation (Async Job + Polling + Download) ----------
app.post('/api/ai/video', guardRoute(8, 60_000), (req, res) => {
  if (!getFreeFirstPolicy().allowVideoGeneration) {
    res.status(403).json({
      code: 'BILLING_APPROVAL_REQUIRED',
      error: 'Gemini Video Studio is disabled under the FREE-FIRST policy.',
      hint: 'No paid video generation API was called. Set EDUZONE_ALLOW_PAID_VIDEO=true only after explicitly approving billing.',
    });
    return;
  }

  const parsed = videoRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Invalid video generation request.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  if (!isGeminiConfigured()) {
    res.status(503).json({
      code: 'MISSING_API_KEY',
      error: 'Server API credentials are not configured.',
      hint: 'Set GEMINI_API_KEY in your server environment variables and restart.',
    });
    return;
  }

  const refImage = parsed.data.referenceImage
    ? {
        mimeType: parsed.data.referenceImage.mimeType,
        data: stripDataUrlPrefix(parsed.data.referenceImage.data),
      }
    : undefined;

  if (refImage) {
    const err = validateImageUpload(refImage.mimeType, refImage.data);
    if (err) {
      res.status(400).json({ code: 'INVALID_IMAGE', error: err });
      return;
    }
  }

  const job = providers.video.startVideoJob({
    ...parsed.data,
    referenceImage: refImage,
  });

  res.status(202).json(job);
});

app.get('/api/ai/video/:operationId', (req, res) => {
  const opId = String(req.params.operationId ?? '').trim();
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(opId)) {
    res.status(400).json({ code: 'INVALID_OPERATION_ID', error: 'Invalid operation ID.' });
    return;
  }
  const status = providers.video.getJobStatus(opId);
  if (!status) {
    res.status(404).json({
      code: 'JOB_NOT_FOUND',
      error: 'Video generation job not found or expired.',
    });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json(status);
});

app.get('/api/ai/video/:operationId/download', (req, res) => {
  const opId = String(req.params.operationId ?? '').trim();
  if (!/^[a-zA-Z0-9-]{8,80}$/.test(opId)) {
    res.status(400).json({ code: 'INVALID_OPERATION_ID', error: 'Invalid operation ID.' });
    return;
  }
  const binary = providers.video.getJobBinary(opId);
  if (!binary) {
    res.status(404).json({
      code: 'VIDEO_NOT_READY',
      error: 'Video file is not available or has expired from server memory.',
    });
    return;
  }

  res.setHeader('Content-Type', binary.mimeType);
  res.setHeader('Content-Length', String(binary.buffer.byteLength));
  if (req.query.download === '1') {
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${binary.filename}"`,
    );
  }
  res.send(binary.buffer);
});

// ---------- Document AI ----------
app.post('/api/ai/document', guardRoute(25, 60_000), async (req, res) => {
  const parsed = documentRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Invalid document analysis request.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  if (!getFreeFirstPolicy().allowPaidChatModels && isPaidChatModel(parsed.data.model)) {
    res.status(403).json({
      code: 'BILLING_APPROVAL_REQUIRED',
      error: `Model "${parsed.data.model}" is disabled under the FREE-FIRST policy.`,
      hint: 'Use a free-tier model (gemini-3.5-flash-lite or gemini-helium) unless you explicitly approve paid models.',
    });
    return;
  }

  let fileBase64: string | undefined;
  if (parsed.data.fileBase64) {
    fileBase64 = stripDataUrlPrefix(parsed.data.fileBase64);
    const err = validateDocumentUpload(parsed.data.documentMimeType, fileBase64);
    if (err) {
      res.status(400).json({ code: 'INVALID_DOCUMENT', error: err });
      return;
    }
  }

  try {
    const result = await providers.document.analyze({
      ...parsed.data,
      fileBase64,
    });
    res.json(result);
  } catch (err) {
    const normalized = normalizeAIError(err);
    res.status(normalized.status).json(normalized);
  }
});

// ---------- Voice AI: Text to Speech & Transcription ----------
app.post('/api/ai/audio/tts', guardRoute(25, 60_000), async (req, res) => {
  if (!getFreeFirstPolicy().allowServerAudio) {
    res.status(403).json({
      code: 'BILLING_APPROVAL_REQUIRED',
      error: 'Server-side Gemini TTS is disabled under the FREE-FIRST policy.',
      hint: 'Browser-native Speech Synthesis remains available at zero cost. Set EDUZONE_ALLOW_SERVER_AUDIO=true only after explicitly approving server audio billing.',
    });
    return;
  }

  const parsed = ttsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Invalid speech synthesis request.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  try {
    const result = await providers.audio.synthesize(parsed.data);
    res.json(result);
  } catch (err) {
    const normalized = normalizeAIError(err);
    res.status(normalized.status).json(normalized);
  }
});

app.post('/api/ai/audio/transcribe', guardRoute(20, 60_000), async (req, res) => {
  if (!getFreeFirstPolicy().allowServerAudio) {
    res.status(403).json({
      code: 'BILLING_APPROVAL_REQUIRED',
      error: 'Server-side Gemini transcription is disabled under the FREE-FIRST policy.',
      hint: 'Browser-native Speech Recognition (Live Dictation) remains available at zero cost. Set EDUZONE_ALLOW_SERVER_AUDIO=true only after explicitly approving server audio billing.',
    });
    return;
  }

  const parsed = transcribeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      error: 'Invalid audio transcription request.',
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const audioBase64 = stripDataUrlPrefix(parsed.data.audioBase64);
  const validationError = validateAudioUpload(parsed.data.mimeType, audioBase64);
  if (validationError) {
    res.status(400).json({ code: 'INVALID_AUDIO', error: validationError });
    return;
  }

  try {
    const result = await providers.audio.transcribe({
      ...parsed.data,
      audioBase64,
    });
    res.json(result);
  } catch (err) {
    const normalized = normalizeAIError(err);
    res.status(normalized.status).json(normalized);
  }
});

// Return JSON for unknown /api/* routes instead of SPA index.html
app.use('/api', (_req, res) => {
  res.status(404).json({ code: 'NOT_FOUND', error: 'API endpoint not found.' });
});

// JSON body parse error handler
app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
  if (err.type === 'entity.too.large') {
    res.status(413).json({
      code: 'PAYLOAD_TOO_LARGE',
      error: 'Uploaded payload is too large. Please use a smaller file.',
    });
    return;
  }
  if (err instanceof SyntaxError && err.status === 400) {
    res.status(400).json({ code: 'INVALID_JSON', error: 'Malformed JSON request body.' });
    return;
  }
  next(err);
});

async function startServer() {
  if (!IS_PROD) {
    // HMR is disabled in this middleware host; prevent Vite 8's /@vite/client from
    // attempting a failing WebSocket connection to port 24678 while keeping CSS injection working.
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, query) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const hash = url.includes('#') ? url.slice(url.indexOf('#')) : '';
  const search = url.includes('?') ? url.slice(url.indexOf('?') + 1).replace(/#.*$/, '') : '';
  return pathname + (search ? '?' + search + '&' : '?') + query + hash;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduZone Hub + EduZone AI server running at http://0.0.0.0:${PORT}`);
  });
}

void startServer();
