import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

const ITEM_IMAGE_UPLOAD_DIR = path.resolve(env.UPLOAD_DIR, 'items');
const ALLOWED_IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.heic',
  '.heif',
]);

function ensureUploadDirExists(dirPath: string): void {
  fs.mkdirSync(dirPath, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      ensureUploadDirExists(ITEM_IMAGE_UPLOAD_DIR);
      cb(null, ITEM_IMAGE_UPLOAD_DIR);
    } catch (error) {
      cb(error instanceof Error ? error : new Error('Failed to create upload directory'), '');
    }
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_IMAGE_EXTENSIONS.has(rawExt) ? rawExt : '.jpg';
    const filename = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, filename);
  },
});

const itemImageFilter: multer.Options['fileFilter'] = (_req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
    return;
  }

  cb(new AppError(400, 'Only image files are allowed for item upload'));
};

export const uploadItemImage = multer({
  storage,
  fileFilter: itemImageFilter,
  limits: {
    fileSize: env.MAX_IMAGE_UPLOAD_MB * 1024 * 1024,
  },
}).single('image');
