import QRCode from 'qrcode';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/errors';
import type { UpdateBusinessInput } from './business.schema';

export interface PublicBusiness {
  id: number;
  businessName: string;
  address: string | null;
  phoneNumber: string | null;
  qr: string;
  createdAt: Date;
  updatedAt: Date;
}

export const publicBusinessSelect = {
  id: true,
  businessName: true,
  address: true,
  phoneNumber: true,
  qr: true,
  createdAt: true,
  updatedAt: true,
} as const;

export function buildBusinessQrPayload(businessId: number): string {
  const baseUrl = env.CORS_ORIGIN.replace(/\/+$/, '');
  return `${baseUrl}/business/${businessId}`;
}

export async function generateBusinessQr(businessId: number): Promise<string> {
  const payload = buildBusinessQrPayload(businessId);
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 300,
  });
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

export async function getMyBusiness(userId: string): Promise<PublicBusiness> {
  const businessId = await getUserBusinessId(userId);

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: publicBusinessSelect,
  });

  if (!business) {
    throw new AppError(404, 'Business not found');
  }

  return business;
}

export async function getPublicBusinessById(businessId: number): Promise<PublicBusiness> {
  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: publicBusinessSelect,
  });

  if (!business) {
    throw new AppError(404, 'Business not found');
  }

  return business;
}

export async function getBusinessById(userId: string, businessId: number): Promise<PublicBusiness> {
  const userBusinessId = await getUserBusinessId(userId);

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    select: publicBusinessSelect,
  });

  if (!business) {
    throw new AppError(404, 'Business not found');
  }

  if (business.id !== userBusinessId) {
    throw new AppError(403, 'You do not have permission to access this business');
  }

  return business;
}

export async function updateMyBusiness(
  userId: string,
  input: UpdateBusinessInput,
): Promise<PublicBusiness> {
  const businessId = await getUserBusinessId(userId);

  const data: {
    businessName?: string;
    address?: string | null;
    phoneNumber?: string | null;
  } = {};

  if (input.businessName !== undefined) {
    data.businessName = input.businessName;
  }
  if (input.address !== undefined) {
    data.address = input.address;
  }
  if (input.phoneNumber !== undefined) {
    data.phoneNumber = input.phoneNumber;
  }

  return prisma.business.update({
    where: { id: businessId },
    data,
    select: publicBusinessSelect,
  });
}

export async function regenerateMyBusinessQr(userId: string): Promise<PublicBusiness> {
  const businessId = await getUserBusinessId(userId);
  const qr = await generateBusinessQr(businessId);

  return prisma.business.update({
    where: { id: businessId },
    data: { qr },
    select: publicBusinessSelect,
  });
}
