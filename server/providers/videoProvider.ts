import crypto from 'node:crypto';
import { VIDEO_MODELS, isAllowedModel } from '../config.ts';
import { getApiKey, getMediaBetaAiClient, normalizeAIError } from '../geminiClient.ts';
import type {
  VideoGenRequest,
  VideoJobPublicState,
  VideoJobStatus,
  VideoProvider,
} from './types.ts';

interface InternalVideoJob {
  operationId: string;
  model: string;
  status: VideoJobStatus;
  stage: string;
  createdAt: number;
  updatedAt: number;
  mimeType?: string;
  buffer?: Buffer;
  filename?: string;
  error?: string;
  hint?: string;
}

const JOB_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_JOBS = 20;
const VIDEO_TIMEOUT_MS = 300_000; // 5 minutes

const MODE_PREFIX: Record<string, string> = {
  'text-to-video': '',
  'image-to-video': 'Animate the provided reference image naturally.',
  'educational-video':
    'Educational visual explainer style: crisp, clear motion, steady camera, easy-to-follow visual storytelling.',
  'animated-story':
    'Animated storybook sequence with expressive movement, warm lighting, and cohesive visual world.',
  'cinematic-video':
    'Cinematic shot with smooth camera movement, dramatic natural lighting, shallow depth of field, and filmic composition.',
  'product-promo':
    'Clean commercial product presentation with smooth orbit motion, crisp studio lighting, and refined framing.',
};

const jobs = new Map<string, InternalVideoJob>();

function pruneJobs() {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (now - job.updatedAt > JOB_TTL_MS) {
      jobs.delete(id);
    }
  }
  if (jobs.size > MAX_JOBS) {
    const oldest = Array.from(jobs.values()).sort((a, b) => a.createdAt - b.createdAt);
    while (jobs.size > MAX_JOBS && oldest.length > 0) {
      const victim = oldest.shift();
      if (victim) jobs.delete(victim.operationId);
    }
  }
}

function toPublicState(job: InternalVideoJob): VideoJobPublicState {
  const elapsedSeconds = Math.max(0, Math.floor((Date.now() - job.createdAt) / 1000));
  return {
    operationId: job.operationId,
    model: job.model,
    status: job.status,
    stage: job.stage,
    createdAt: job.createdAt,
    updatedAt: job.updatedAt,
    elapsedSeconds,
    mimeType: job.mimeType,
    sizeBytes: job.buffer?.byteLength,
    downloadUrl:
      job.status === 'completed' && job.buffer
        ? `/api/ai/video/${encodeURIComponent(job.operationId)}/download`
        : undefined,
    error: job.error,
    hint: job.hint,
  };
}

export class GeminiVideoProvider implements VideoProvider {
  readonly id = 'google-gemini-video';

  startVideoJob(req: VideoGenRequest): VideoJobPublicState {
    pruneJobs();

    const defaultModel = process.env.GEMINI_VIDEO_MODEL?.trim() || 'gemini-omni-1.2-flash';
    const model = isAllowedModel(
      req.model,
      VIDEO_MODELS,
      isAllowedModel(defaultModel, VIDEO_MODELS, 'gemini-omni-1.2-flash'),
    );

    const operationId = crypto.randomUUID();
    const now = Date.now();
    const job: InternalVideoJob = {
      operationId,
      model,
      status: 'queued',
      stage: 'Queued for video generation',
      createdAt: now,
      updatedAt: now,
    };

    jobs.set(operationId, job);

    // Kick off real asynchronous upstream video generation
    void this.runJob(job, req);

    return toPublicState(job);
  }

  private async runJob(job: InternalVideoJob, req: VideoGenRequest): Promise<void> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), VIDEO_TIMEOUT_MS);

    try {
      const mediaBetaAi = getMediaBetaAiClient();
      job.status = 'processing';
      job.stage = 'Submitting video generation request to Gemini API';
      job.updatedAt = Date.now();

      const prefix = MODE_PREFIX[req.mode];
      const fullPrompt = prefix ? `${prefix} ${req.prompt.trim()}` : req.prompt.trim();

      const input: string | Array<Record<string, unknown>> = req.referenceImage
        ? [
            {
              type: 'image',
              mime_type: req.referenceImage.mimeType,
              data: req.referenceImage.data,
            },
            {
              type: 'text',
              text: fullPrompt,
            },
          ]
        : fullPrompt;

      const interaction = await mediaBetaAi.interactions.create(
        {
          model: job.model,
          input: input as never,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: req.aspectRatio,
            duration: req.duration,
            resolution: req.resolution,
          } as never,
        },
        {
          timeout: VIDEO_TIMEOUT_MS,
          signal: controller.signal,
        },
      );

      job.stage = 'Retrieving generated video bytes';
      job.updatedAt = Date.now();

      const videoPart = (
        interaction as {
          output_video?: { data?: string; uri?: string; mime_type?: string } | null;
          status?: string;
        }
      ).output_video;

      let videoBuffer: Buffer;
      let mimeType = videoPart?.mime_type || 'video/mp4';

      if (videoPart?.data) {
        videoBuffer = Buffer.from(videoPart.data, 'base64');
      } else if (videoPart?.uri) {
        // Strict SSRF safeguard: only fetch URIs from Google's official API host
        const parsedUri = new URL(videoPart.uri);
        if (
          parsedUri.protocol !== 'https:' ||
          parsedUri.hostname !== 'generativelanguage.googleapis.com'
        ) {
          throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
        }
        const upstream = await fetch(parsedUri, {
          headers: { 'x-goog-api-key': getApiKey() },
          signal: controller.signal,
        });
        if (!upstream.ok) {
          throw new Error(`Video download failed with HTTP ${upstream.status}`);
        }
        const contentType = upstream.headers.get('content-type');
        if (contentType && contentType.startsWith('video/')) {
          mimeType = contentType.split(';')[0];
        }
        videoBuffer = Buffer.from(await upstream.arrayBuffer());
      } else {
        throw new Error(
          `No video output returned (status: ${(interaction as { status?: string }).status ?? 'unknown'})`,
        );
      }

      const ext = mimeType.includes('webm') ? 'webm' : 'mp4';
      job.buffer = videoBuffer;
      job.mimeType = mimeType;
      job.filename = `eduzone-ai-video-${job.operationId.slice(0, 8)}.${ext}`;
      job.status = 'completed';
      job.stage = 'Video ready';
      job.updatedAt = Date.now();
    } catch (err) {
      const normalized = normalizeAIError(err);
      job.status = normalized.code === 'TIMEOUT' ? 'timeout' : 'failed';
      job.stage = job.status === 'timeout' ? 'Timed out' : 'Generation failed';
      job.error = normalized.error;
      job.hint = normalized.hint;
      job.updatedAt = Date.now();
    } finally {
      clearTimeout(timer);
    }
  }

  getJobStatus(operationId: string): VideoJobPublicState | null {
    pruneJobs();
    const job = jobs.get(operationId);
    if (!job) return null;
    return toPublicState(job);
  }

  getJobBinary(
    operationId: string,
  ): { buffer: Buffer; mimeType: string; filename: string } | null {
    pruneJobs();
    const job = jobs.get(operationId);
    if (!job || job.status !== 'completed' || !job.buffer || !job.mimeType) {
      return null;
    }
    return {
      buffer: job.buffer,
      mimeType: job.mimeType,
      filename: job.filename ?? `eduzone-ai-video.mp4`,
    };
  }
}
