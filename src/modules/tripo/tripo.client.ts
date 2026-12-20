import { env } from '../../config/env';
import type {
  TripoImageToModelRequest,
  TripoImageToModelResponse,
  TripoPollResponse,
  TripoTask,
  UploadImageResponse,
} from './tripo.types';
import { TripoError, TripoErrorKind } from './tripo.errors';
import fs from 'node:fs/promises';

const SUPPORTED_INPUT_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const BASE_URL = env.TRIPO_API_BASE_URL.replace(/\/+$/, '');

function headers(includeJson?: boolean): Record<string, string> {
  const h: Record<string, string> = {
    Authorization: `Bearer ${env.TRIPO_API_KEY}`,
  };
  if (includeJson) {
    h['Content-Type'] = 'application/json';
  }
  return h;
}

type FetchError = Error & { status?: number };

function classifyRetryable(error: unknown): 'retryable' | 'non_retryable' {
  const status = (error as FetchError | null | undefined)?.status ?? 500;
  return status === 429 || status >= 500 ? 'retryable' : 'non_retryable';
}

async function fetchTripo<T>(path: string, init: RequestInit): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const response = await fetch(url, init);
  let body: unknown = null;

  if (response.status !== 204) {
    const text = await response.text();
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
  }

  if (!response.ok) {
    const err = new Error(
      typeof body === 'string'
        ? body
        : typeof body === 'object' && body != null && 'message' in body
          ? String((body as { message?: unknown }).message)
          : `Tripo API returned ${response.status}`,
    ) as FetchError;
    err.status = response.status;
    throw err;
  }

  return body as T;
}

export async function uploadImage(
  imagePath: string,
  mimeType: string,
): Promise<{ file_token: string }> {
  if (!SUPPORTED_INPUT_MIME_TYPES.includes(mimeType)) {
    throw new TripoError({
      message: `Unsupported image MIME type: ${mimeType}`,
      kind: TripoErrorKind.non_retryable,
      httpStatus: 400,
      tripoMessage: `Unsupported image MIME type: ${mimeType}`,
    });
  }

  const formData = new FormData();
  const file = await fs.readFile(imagePath);
  const blob = new Blob([file], { type: mimeType });
  formData.append('image', blob, 'image.jpg');

  try {
    const result = await fetchTripo<{ file_token: string }>(
      '/v3/upload',
      {
        method: 'POST',
        headers: headers(),
        body: formData,
      },
    );
    if (!result.file_token) {
      throw new TripoError({
        message: 'Tripo upload did not return a file_token',
        kind: TripoErrorKind.non_retryable,
        httpStatus: 502,
        tripoMessage: 'No file_token',
      });
    }
    return { file_token: result.file_token };
  } catch (error) {
    if (error instanceof TripoError) throw error;
    throw new TripoError({
      message: error instanceof Error ? error.message : 'Tripo upload failed',
      kind: classifyRetryable(error),
      httpStatus: (error as FetchError).status,
      tripoMessage: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function createImageToModelTask(
  input: TripoImageToModelRequest,
): Promise<{ task_id: string }> {
  try {
    const result = await fetchTripo<{
      code?: number;
      message?: string;
      task_id?: string;
      task?: { id: string };
    }>(
      '/v3/generation/image-to-model',
      {
        method: 'POST',
        headers: headers(true),
        body: JSON.stringify(input),
      },
    );

    if (result.code != null && result.code !== 0) {
      throw new TripoError({
        message: result.message ?? 'Tripo task submission failed',
        kind: result.code >= 500 || result.code === 429 ? 'retryable' : 'non_retryable',
        code: result.code,
        httpStatus: result.code >= 400 ? result.code : 400,
        tripoMessage: result.message ?? String(result.code),
      });
    }

    if (!result.task_id) {
      throw new TripoError({
        message: 'Tripo submission did not return a task_id',
        kind: TripoErrorKind.non_retryable,
        httpStatus: 502,
        tripoMessage: 'Missing task_id',
      });
    }

    return { task_id: result.task_id };
  } catch (error) {
    if (error instanceof TripoError) throw error;
    throw new TripoError({
      message: error instanceof Error ? error.message : 'Tripo task submission failed',
      kind: classifyRetryable(error),
      httpStatus: (error as FetchError).status,
      tripoMessage: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function getTaskStatus(
  taskId: string,
): Promise<TripoPollResponse> {
  try {
    const result = await fetchTripo<{
      code?: number;
      message?: string;
      task?: TripoTask;
    }>(
      `/v3/tasks/${encodeURIComponent(taskId)}`,
      {
        method: 'GET',
        headers: headers(),
      },
    );

    if (result.code != null && result.code !== 0) {
      throw new TripoError({
        message: result.message ?? 'Tripo task status fetch failed',
        kind: result.code >= 500 || result.code === 429 ? 'retryable' : 'non_retryable',
        code: result.code,
        httpStatus: result.code >= 400 ? result.code : 400,
        tripoMessage: result.message ?? String(result.code),
      });
    }

    return result as TripoPollResponse;
  } catch (error) {
    if (error instanceof TripoError) throw error;
    throw new TripoError({
      message: error instanceof Error ? error.message : 'Tripo task poll failed',
      kind: classifyRetryable(error),
      httpStatus: (error as FetchError).status,
      tripoMessage: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function downloadModelOutput(
  modelUrl: string,
): Promise<Buffer> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch(modelUrl, { signal: controller.signal });
    if (!response.ok) {
      throw new TripoError({
        message: `Tripo model download failed with HTTP ${response.status}`,
        kind: response.status >= 500 || response.status === 429 ? 'retryable' : 'non_retryable',
        httpStatus: response.status,
        tripoMessage: `HTTP ${response.status}`,
      });
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    return buffer;
  } finally {
    clearTimeout(timeout);
  }
}