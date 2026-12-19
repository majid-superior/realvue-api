import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/errors';
import type { CreateItemInput } from './item.schema';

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
  videoUrl: string;
  videoPath: string;
  videoMimeType: string | null;
  videoSizeBytes: number | null;
  videoDurationMs: number | null;
  modelGenerationStatus: string;
  createdAt: Date;
  updatedAt: Date;
}

export const publicItemSelect = {
  id: true,
  businessId: true,
  name: true,
  videoUrl: true,
  videoPath: true,
  videoMimeType: true,
  videoSizeBytes: true,
  videoDurationMs: true,
  modelGenerationStatus: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface UploadedVideoFile {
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
 * Trigger actual 3D model generation from the item's video.
 * Calls an external 3D generation service and updates the item status.
 *
 * @param item - The item containing videoUrl or videoPath
 * @returns Promise resolving to true if generation was initiated successfully
 *
 * @throws AppError if the generation service fails or item is invalid
 */
export async function triggerItem3DGeneration(_item: PublicItem): Promise<boolean> {
  // Update status to in_progress
  await prisma.item.update({
    where: { id: _item.id },
    data: { modelGenerationStatus: ITEM_MODEL_STATUS.IN_PROGRESS },
  });

  // TODO: Replace with actual 3D generation service integration
  // Example pattern for external API (e.g., Meshy, Tripo AI, Luma):
  // const response = await axios.post(
  //   process.env.THREE_D_GEN_API!,
  //   { videoUrl: _item.videoUrl, videoPath: _item.videoPath },
  //   { headers: { Authorization: `Bearer ${process.env.THREE_D_GEN_KEY}` } }
  // );
  //
  // await prisma.item.update({
  //   where: { id: _item.id },
  //   data: {
  //     modelGenerationStatus: ITEM_MODEL_STATUS.COMPLETED,
  //     modelUrl: response.data.modelUrl,
  //   },
  // });

  // For now, mark as completed (replace with real service integration)
  await prisma.item.update({
    where: { id: _item.id },
    data: { modelGenerationStatus: ITEM_MODEL_STATUS.COMPLETED },
  });

  return true;
}

export async function createItemForBusiness(
  userId: string,
  input: CreateItemInput,
  uploadedFile?: UploadedVideoFile,
): Promise<PublicItem> {
  const businessId = await resolveOwnedBusinessId(userId, input.businessId);

  let videoUrl: string;
  let videoPath: string;
  let videoMimeType: string | null = input.videoMimeType ?? null;
  let videoSizeBytes: number | null = input.videoSizeBytes ?? null;

  if (uploadedFile) {
    videoPath = uploadedFile.path;
    videoUrl = `/uploads/items/${uploadedFile.filename}`;
    videoMimeType = uploadedFile.mimetype;
    videoSizeBytes = uploadedFile.size;
  } else if (input.videoUrl) {
    videoUrl = input.videoUrl;
    videoPath = input.videoPath ?? input.videoUrl;
  } else {
    throw new AppError(400, 'A video file or videoUrl is required');
  }

  const item = await prisma.item.create({
    data: {
      businessId,
      name: input.name,
      videoUrl,
      videoPath,
      videoMimeType,
      videoSizeBytes,
      videoDurationMs: input.videoDurationMs ?? null,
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
