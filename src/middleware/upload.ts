import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const ITEM_VIDEO_UPLOAD_DIR = path.resolve(env.UPLOAD_DIR, 'items');
const ALLOWED_VIDEO_EXTENSIONS = new Set(['.mp4', '.webm', '.mov', '.avi', '.mkv', '.m4v', '.ogg']);

function ensureUploadDirExists(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      ensureUploadDirExists(ITEM_VIDEO_UPLOAD_DIR);
      cb(null, ITEM_VIDEO_UPLOAD_DIR);
    } catch (error) {
      cb(error instanceof Error ? error : new Error('Failed to create upload directory'), '');
    }
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_VIDEO_EXTENSIONS.has(rawExt) ? rawExt : '.mp4';
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, filename);
  },
});

const itemVideoFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (file.mimetype.startsWith('video/')) {
    cb(null, true);
    return;
  }

  cb(new AppError(400, 'Only video files are allowed for item upload'));
};

export const uploadItemVideo = multer({
  storage,
  fileFilter: itemVideoFilter,
  limits: {
    fileSize: env.MAX_VIDEO_UPLOAD_MB * 1024 * 1024,
  },
}).single('video');
