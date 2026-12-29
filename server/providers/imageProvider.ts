import crypto from 'node:crypto';
import {
  IMAGE_MODELS,
  NANO_BANANA_EXTRA_RATIOS,
  STANDARD_IMAGE_ASPECT_RATIOS,
  isAllowedModel,
} from '../config.ts';
import { getAiClient } from '../geminiClient.ts';
import type {
  GeneratedImageItem,
  ImageGenRequest,
  ImageGenResult,
  ImageProvider,
} from './types.ts';

const MODE_PROMPTS: Record<string, string> = {
  'text-to-image': '',
  'image-to-image': 'Create a new illustration guided by the attached reference image.',
  'image-edit': 'Edit the attached image carefully according to the instructions while preserving untouched details.',
  'image-variation': 'Create a fresh creative variation inspired by the attached reference image.',
  'educational-illustration':
    'Clean, accurate educational illustration with clear visual hierarchy, crisp composition, and learner-friendly aesthetics.',
  '3d-animated':
    'Charming 3D animated illustration style with soft global illumination, tactile materials, expressive lighting, and polished rendering.',
  'character-design':
    'Cohesive character design sheet feel, crisp silhouette, expressive pose, balanced color palette, clean background.',
  'poster-generator':
    'High-impact modern poster composition with bold focal hierarchy, balanced negative space, and crisp graphic layout.',
  'storybook-illustration':
    'Warm storybook illustration with rich atmosphere, painterly textures, gentle depth of field, and narrative charm.',
  'image-enhancement':
    'Enhance clarity, lighting, sharpness, and visual balance of the attached image while staying faithful to the original subject.',
};

function buildImagePrompt(req: ImageGenRequest): string {
  const parts: string[] = [];
  const modeDirective = MODE_PROMPTS[req.mode];
  if (modeDirective) parts.push(modeDirective);
  if (req.style && req.style !== 'auto') {
    parts.push(`Visual style: ${req.style}.`);
  }
  parts.push(req.prompt.trim());
  if (req.negativePrompt?.trim()) {
    parts.push(`Avoid: ${req.negativePrompt.trim()}.`);
  }
  return parts.join(' ');
}

function normalizeAspectRatioForModel(model: string, ratio: string): string {
  if (model === 'gemini-nano-banana-3') {
    const allowed = new Set<string>([
      ...STANDARD_IMAGE_ASPECT_RATIOS,
      ...NANO_BANANA_EXTRA_RATIOS,
    ]);
    return allowed.has(ratio) ? ratio : '1:1';
  }
  const standard = new Set<string>(STANDARD_IMAGE_ASPECT_RATIOS);
  return standard.has(ratio) ? ratio : '1:1';
}

function supportsImageSize(model: string): boolean {
  return model === 'gemini-nano-banana-3' || model === 'gemini-3-pro-image';
}

function collectImages(interaction: {
  output_image?: { data?: string; mime_type?: string } | null;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; data?: string; mime_type?: string; text?: string }>;
  }>;
}): GeneratedImageItem[] {
  const items: GeneratedImageItem[] = [];
  const seen = new Set<string>();

  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      let stepCaption = '';
      for (const block of step.content ?? []) {
        if (block.type === 'text' && block.text) {
          stepCaption += (stepCaption ? ' ' : '') + block.text;
        }
      }
      for (const block of step.content ?? []) {
        if (block.type === 'image' && block.data) {
          const fingerprint = block.data.slice(0, 64);
          if (!seen.has(fingerprint)) {
            seen.add(fingerprint);
            items.push({
              id: crypto.randomUUID(),
              mimeType: block.mime_type || 'image/png',
              data: block.data,
              caption: stepCaption || undefined,
            });
          }
        }
      }
    }
  }

  if (items.length === 0 && interaction.output_image?.data) {
    items.push({
      id: crypto.randomUUID(),
      mimeType: interaction.output_image.mime_type || 'image/png',
      data: interaction.output_image.data,
    });
  }

  return items;
}

export class GeminiImageProvider implements ImageProvider {
  readonly id = 'google-gemini-image';

  async generateImages(req: ImageGenRequest): Promise<ImageGenResult> {
    const ai = getAiClient();
    const defaultModel = process.env.GEMINI_IMAGE_MODEL?.trim() || 'gemini-3.1-flash-lite-image';
    const model = isAllowedModel(
      req.model,
      IMAGE_MODELS,
      isAllowedModel(defaultModel, IMAGE_MODELS, 'gemini-3.1-flash-lite-image'),
    );

    const promptText = buildImagePrompt(req);
    const aspectRatio = normalizeAspectRatioForModel(model, req.aspectRatio);
    const count = Math.min(Math.max(req.count || 1, 1), 4);

    const input: string | Array<Record<string, unknown>> = req.referenceImage
      ? [
          {
            type: 'image',
            data: req.referenceImage.data,
            mime_type: req.referenceImage.mimeType,
          },
          {
            type: 'text',
            text: promptText,
          },
        ]
      : promptText;

    const responseFormat: Record<string, unknown> = {
      type: 'image',
      aspect_ratio: aspectRatio,
    };
    if (req.imageSize && supportsImageSize(model)) {
      responseFormat.image_size = req.imageSize;
    }

    const images: GeneratedImageItem[] = [];
    for (let i = 0; i < count; i += 1) {
      const interaction = await ai.interactions.create({
        model,
        input: input as never,
        response_format: responseFormat as never,
        store: false,
      });

      const batch = collectImages(
        interaction as {
          output_image?: { data?: string; mime_type?: string } | null;
          steps?: Array<{
            type?: string;
            content?: Array<{ type?: string; data?: string; mime_type?: string; text?: string }>;
          }>;
        },
      );
      images.push(...batch);
    }

    if (images.length === 0) {
      const err = new Error(
        'The image model did not return any image output for this prompt. Try refining your prompt or switching models.',
      ) as Error & { statusCode?: number; code?: string };
      err.statusCode = 502;
      err.code = 'NO_IMAGE_OUTPUT';
      throw err;
    }

    return {
      model,
      images,
      note:
        req.negativePrompt?.trim()
          ? 'Negative prompt guidance was integrated into the instruction text.'
          : undefined,
    };
  }
}
