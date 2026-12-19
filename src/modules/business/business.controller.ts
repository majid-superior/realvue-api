import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { businessIdParamSchema, updateBusinessSchema } from './business.schema';
import {
  getBusinessById,
  getMyBusiness,
  getPublicBusinessById,
  regenerateMyBusinessQr,
  updateMyBusiness,
} from './business.service';

function requireUserId(req: Request): string {
  const userId = req.user?.id;
  if (!userId) {
    throw new AppError(401, 'Authentication required');
  }
  return userId;
}

export async function getMyBusinessHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const business = await getMyBusiness(userId);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function getPublicBusinessByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { id } = businessIdParamSchema.parse(req.params);
    const business = await getPublicBusinessById(id);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function getBusinessByIdHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const { id } = businessIdParamSchema.parse(req.params);
    const business = await getBusinessById(userId, id);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function updateMyBusinessHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const input = updateBusinessSchema.parse(req.body);
    const business = await updateMyBusiness(userId, input);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}

export async function regenerateMyBusinessQrHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = requireUserId(req);
    const business = await regenerateMyBusinessQr(userId);
    res.status(200).json({ business });
  } catch (error) {
    next(error);
  }
}
