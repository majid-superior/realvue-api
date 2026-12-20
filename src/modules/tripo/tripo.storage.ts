import { env } from '../../config/env';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';

export type ModelStorageProvider = 'local' | 's3' | 'r2' | 'gcs';

export interface ModelStorage {
  upload(buffer: Buffer, filename: string): Promise<string>;
}

function getProvider(): ModelStorageProvider {
  const raw = (process.env.MODEL_STORAGE_PROVIDER as ModelStorageProvider | undefined) ?? 'local';
  return ['local', 's3', 'r2', 'gcs'].includes(raw) ? raw : 'local';
}

export class LocalModelStorage implements ModelStorage {
  private readonly dir: string;

  constructor(dir?: string) {
    this.dir = dir ?? path.resolve(env.UPLOAD_DIR, 'models');
  }

  async upload(buffer: Buffer, filename: string): Promise<string> {
    await fs.mkdir(this.dir, { recursive: true });
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const outPath = path.join(this.dir, `${Date.now()}-${crypto.randomUUID()}-${safeName}`);
    await fs.writeFile(outPath, buffer);
    return `/uploads/models/${safeName}`;
  }
}

export async function createModelStorage(): Promise<ModelStorage> {
  const provider = getProvider();
  switch (provider) {
    case 'local':
      return new LocalModelStorage();
    case 's3':
    case 'r2':
    case 'gcs':
      // S3/R2/GCS support can be enabled here by adding the respective SDK
      // (e.g. @aws-sdk/client-s3) and wiring the bucket via env vars.
      throw new Error(`Model storage provider "${provider}" is not yet implemented`);
    default:
      return new LocalModelStorage();
  }
}