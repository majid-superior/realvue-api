import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/errors';
import {
  generateBusinessQr,
  publicBusinessSelect,
  type PublicBusiness,
} from '../business/business.service';
import type { LoginInput, RegisterInput } from './auth.schema';

const SALT_ROUNDS = 12;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  businessId: number;
  business: PublicBusiness;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface JwtPayload {
  sub: string;
  email: string;
}

function signAuthToken(user: PublicUser): string {
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
  };

  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };

  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function toPublicUser(user: {
  id: string;
  name: string;
  email: string;
  businessId: number;
  business: PublicBusiness;
}): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    businessId: user.businessId,
    business: user.business,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResponse> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  try {
    const user = await prisma.$transaction(async (tx) => {
      const createdBusiness = await tx.business.create({
        data: {
          businessName: input.businessName,
          qr: '',
        },
        select: { id: true },
      });

      const qr = await generateBusinessQr(createdBusiness.id);

      await tx.business.update({
        where: { id: createdBusiness.id },
        data: { qr },
      });

      return tx.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash,
          businessId: createdBusiness.id,
        },
        select: {
          id: true,
          name: true,
          email: true,
          businessId: true,
          business: {
            select: publicBusinessSelect,
          },
        },
      });
    });

    const publicUser = toPublicUser(user);
    const token = signAuthToken(publicUser);

    return { token, user: publicUser };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppError(409, 'Email is already registered');
    }
    throw error;
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResponse> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      name: true,
      email: true,
      businessId: true,
      passwordHash: true,
      business: {
        select: publicBusinessSelect,
      },
    },
  });

  if (!user) {
    throw new AppError(401, 'Invalid email or password');
  }

  const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password');
  }

  const publicUser = toPublicUser(user);
  const token = signAuthToken(publicUser);

  return { token, user: publicUser };
}
