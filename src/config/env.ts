import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  CORS_ORIGIN: z.string().url().default('http://localhost:5173'),
  UPLOAD_DIR: z.string().min(1).default('uploads'),
  MAX_IMAGE_UPLOAD_MB: z.coerce.number().int().positive().default(20),
  TRIPO_API_KEY: z.string().min(1, 'TRIPO_API_KEY is required'),
  TRIPO_API_BASE_URL: z.string().url().default('https://openapi.tripo3d.ai'),
  TRIPO_DEFAULT_MODEL: z.string().default('v3.1-20260211'),
  TRIPO_FACE_LIMIT: z.coerce.number().int().positive().default(160),
  TRIPO_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(3000),
  TRIPO_POLL_TIMEOUT_MS: z.coerce.number().int().positive().default(300000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

export const env = parsed.data;
