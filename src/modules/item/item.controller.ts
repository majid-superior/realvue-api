import fs from 'node:fs/promises';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { businessIdItemsParamSchema, createItemSchema } from './item.schema';
import {
  createItemForBusiness,
  listItemsForBusinessById,
  listItemsForMyBusiness,
} from './item.service';

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(401, 'Authentication required');
  }
  return userId;
}

async function cleanupUploadedFile(filePath: string | undefined): Promise<void> {
  if (!filePath) {
    return;
  }

  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore cleanup errors when removing a rejected upload.
  }
}

export async function createItemHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const input = createItemSchema.parse(req.body);
    const item = await createItemForBusiness(userId, input, req.file);
    res.status(201).json({ item });
  } catch (error) {
    await cleanupUploadedFile(req.file?.path);
    next(error);
  }
}

export async function listMyItemsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const items = await listItemsForMyBusiness(userId);
    res.status(200).json({ items });
  } catch (error) {
    next(error);
  }
}

export async function listBusinessItemsHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const { businessId } = businessIdItemsParamSchema.parse(req.params);
    const items = await listItemsForBusinessById(userId, businessId);
    res.status(200).json({ items });
  } catch (error) {
    next(error);
  }
}
