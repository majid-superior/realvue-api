import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/errors';
import type { CreateItemInput } from './item.schema';
import { generateItemModel } from '../tripo/tripo.service';

export const ITEM_MODEL_STATUS = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  FAILED: 'failed',
  SKIPPED: 'skipped',
} as const;

export type ItemModelGenerationStatus =
  (typeof ITEM_MODEL_STATUS)[keyof typeof ITEM_MODEL_STATUS];

export interface PublicItem {
  id: number;
  businessId: number;
  name: string;
  imageUrl: string;
  imagePath: string;
  imageMimeType: string | null;
  imageSizeBytes: number | null;
  modelGenerationStatus: string;
  modelUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const publicItemSelect = {
  id: true,
  businessId: true,
  name: true,
  imageUrl: true,
  imagePath: true,
  imageMimeType: true,
  imageSizeBytes: true,
  modelGenerationStatus: true,
  modelUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface UploadedImageFile {
  filename: string;
  path: string;
  mimetype: string;
  size: number;
}

async function getUserBusinessId(userId: string): Promise<number> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { businessId: true },
  });

  if (!user) {
    throw new AppError(404, 'User not found');
  }

  return user.businessId;
}

async function resolveOwnedBusinessId(userId: string, requestedBusinessId?: number): Promise<number> {
  const userBusinessId = await getUserBusinessId(userId);

  if (requestedBusinessId === undefined) {
    return userBusinessId;
  }

  const business = await prisma.business.findUnique({
    where: { id: requestedBusinessId },
    select: { id: true },
  });

  if (!business) {
    throw new AppError(404, 'Business not found');
  }

  if (business.id !== userBusinessId) {
    throw new AppError(403, 'You do not have permission to access this business');
  }

  return business.id;
}

/**
 * Trigger actual 3D model generation from the item's image.
 * Calls an external 3D generation service and updates the item status.
 *
 * @param item - The item containing imageUrl or imagePath
 * @returns Promise resolving to true if generation was initiated successfully
 *
 * @throws AppError if the generation service fails or item is invalid
 */
export async function triggerItem3DGeneration(item: PublicItem): Promise<boolean> {
  // Update status to in_progress
  await prisma.item.update({
    where: { id: item.id },
    data: { modelGenerationStatus: ITEM_MODEL_STATUS.IN_PROGRESS },
  });

  try {
    const result = await generateItemModel({
      id: item.id,
      imageUrl: item.imageUrl,
      imagePath: item.imagePath,
      imageMimeType: item.imageMimeType,
    });

    if (result.status === 'completed') {
      await prisma.item.update({
        where: { id: item.id },
        data: {
          modelGenerationStatus: ITEM_MODEL_STATUS.COMPLETED,
          modelUrl: result.modelUrl,
        },
      });
      return true;
    }

    await prisma.item.update({
      where: { id: item.id },
      data: {
        modelGenerationStatus: ITEM_MODEL_STATUS.FAILED,
        modelGenerationError: result.error,
      },
    });
    return false;
  } catch (error) {
    await prisma.item.update({
      where: { id: item.id },
      data: {
        modelGenerationStatus: ITEM_MODEL_STATUS.FAILED,
        modelGenerationError: error instanceof Error ? error.message : String(error),
      },
    });
    return false;
  }
}

export async function createItemForBusiness(
  userId: string,
  input: CreateItemInput,
  uploadedFile?: UploadedImageFile,
): Promise<PublicItem> {
  const businessId = await resolveOwnedBusinessId(userId, input.businessId);

  let imageUrl: string;
  let imagePath: string;
  let imageMimeType: string | null = input.imageMimeType ?? null;
  let imageSizeBytes: number | null = input.imageSizeBytes ?? null;

  if (uploadedFile) {
    imagePath = uploadedFile.path;
    imageUrl = `/uploads/items/${uploadedFile.filename}`;
    imageMimeType = uploadedFile.mimetype;
    imageSizeBytes = uploadedFile.size;
  } else if (input.imageUrl) {
    imageUrl = input.imageUrl;
    imagePath = input.imagePath ?? input.imageUrl;
  } else {
    throw new AppError(400, 'An image file or imageUrl is required');
  }

  const item = await prisma.item.create({
    data: {
      businessId,
      name: input.name,
      imageUrl,
      imagePath,
      imageMimeType,
      imageSizeBytes,
      modelGenerationStatus: ITEM_MODEL_STATUS.PENDING,
    },
    select: publicItemSelect,
  });

  await triggerItem3DGeneration(item);

  return item;
}

export async function listItemsForMyBusiness(userId: string): Promise<PublicItem[]> {
  const businessId = await getUserBusinessId(userId);

  return prisma.item.findMany({
    where: { businessId },
    select: publicItemSelect,
    orderBy: { createdAt: 'desc' },
  });
}

export async function listItemsForBusinessById(
  userId: string,
  businessId: number,
): Promise<PublicItem[]> {
  const ownedBusinessId = await resolveOwnedBusinessId(userId, businessId);

  return prisma.item.findMany({
    where: { businessId: ownedBusinessId },
    select: publicItemSelect,
    orderBy: { createdAt: 'desc' },
  });
}
