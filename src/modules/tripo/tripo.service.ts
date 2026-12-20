import { env } from '../../config/env';
import { uploadImage, createImageToModelTask, getTaskStatus, downloadModelOutput } from './tripo.client';
import { AppError } from '../../utils/errors';
import type { TripoImageToModelRequest, TripoTask } from './tripo.types';
import { createModelStorage } from './tripo.storage';
const SUPPORTED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export interface ItemModelInput {
  id: number;
  imageUrl?: string;
  imagePath?: string;
  imageMimeType?: string | null;
}

export type ItemModelResult =
  | { status: 'completed'; modelUrl: string }
  | { status: 'failed'; error: string };

export interface ResolvedTripoInput {
  inputImage?: string;
  fileToken?: string;
}

/**
 * Resolve the Tripo input for an item:
 * - If `imageUrl` is a public http(s) URL, use it directly.
 * - Otherwise, if `imagePath` points to a local image file, upload it via
 *   Tripo's File Upload API to obtain a `file_token`.
 * - Otherwise, throw an AppError.
 */
export async function resolveTripoInput(item: ItemModelInput): Promise<ResolvedTripoInput> {
  if (item.imageUrl && /^https?:\/\//i.test(item.imageUrl)) {
    return { inputImage: item.imageUrl };
  }

  if (item.imagePath) {
    const mimeType = item.imageMimeType ?? 'image/png';
    if (!SUPPORTED_IMAGE_MIME_TYPES.has(mimeType)) {
      throw new AppError(400, `Unsupported image MIME type for 3D generation: ${mimeType}`);
    }
    const { file_token } = await uploadImage(item.imagePath, mimeType);
    return { fileToken: file_token };
  }

  throw new AppError(400, 'No image available for 3D generation');
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Poll a Tripo task until it reaches a terminal state, the timeout is hit,
 * or the task reports a failure.
 */
export async function pollTripoTask(
  taskId: string,
  options?: { intervalMs?: number; timeoutMs?: number },
): Promise<TripoTask> {
  const intervalMs = options?.intervalMs ?? env.TRIPO_POLL_INTERVAL_MS;
  const timeoutMs = options?.timeoutMs ?? env.TRIPO_POLL_TIMEOUT_MS;
  const startedAt = Date.now();

  let lastTask: TripoTask | null = null;

  while (Date.now() - startedAt < timeoutMs) {
    const res = await getTaskStatus(taskId);
    const task = res?.task ?? null;
    if (task) {
      lastTask = task;
      if (task.status === 'success') {
        return task;
      }
      if (task.status === 'failed') {
        throw new Error(task.error ?? 'Tripo task failed');
      }
    }
    await sleep(intervalMs);
  }

  throw new Error(`Tripo task timed out after ${timeoutMs}ms`);
}


export async function generateItemModel(input: ItemModelInput): Promise<ItemModelResult> {
  const resolved = await resolveTripoInput(input);

  const request: TripoImageToModelRequest = {
    model: env.TRIPO_DEFAULT_MODEL,
    input_format: 'auto',
    texture: true,
    pbr: true,
    face_limit: env.TRIPO_FACE_LIMIT,
    quad: true,
  };

  if (resolved.inputImage) {
    request.input_image = resolved.inputImage;
  } else if (resolved.fileToken) {
    request.file = { file_token: resolved.fileToken };
  }

  let taskId: string;
  try {
    const createResult = await createImageToModelTask(request);
    taskId = createResult.task_id;
  } catch (e) {
    return { status: 'failed', error: String(e) };
  }

  let task: TripoTask;
  try {
    task = await pollTripoTask(taskId);
  } catch (e) {
    return { status: 'failed', error: String(e) };
  }

  if (task.status !== 'success') {
    return { status: 'failed', error: task.error ?? 'Tripo task did not succeed' };
  }

  const modelUrlRaw = task.result?.model_url;
  if (!modelUrlRaw) {
    return { status: 'failed', error: 'No model URL returned from Tripo' };
  }

  const storage = await createModelStorage();
  const buffer = await downloadModelOutput(modelUrlRaw);
  const durableUrl = await storage.upload(buffer, `model-${input.id}.glb`);

  return { status: 'completed', modelUrl: durableUrl };
}
