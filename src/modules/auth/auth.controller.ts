import type { CookieOptions, NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { loginSchema, registerSchema } from './auth.schema';
import { loginUser, registerUser } from './auth.service';

export const AUTH_COOKIE_NAME = 'token';

const DURATION_UNITS_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

function parseDurationMs(value: string, fallbackMs: number): number {
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }

  const match = /^(\d+)([smhd])$/i.exec(trimmed);
  if (!match || !match[1] || !match[2]) {
    return fallbackMs;
  }

  const amount = Number(match[1]);
  const unitMs = DURATION_UNITS_MS[match[2].toLowerCase()];
  return unitMs ? amount * unitMs : fallbackMs;
}

function getAuthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: parseDurationMs(env.JWT_EXPIRES_IN, 7 * 24 * 60 * 60 * 1000),
  };
}

export async function registerHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const input = registerSchema.parse(req.body);
    const result = await registerUser(input);

    res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function loginHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const input = loginSchema.parse(req.body);
    const result = await loginUser(input);

    res.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions());
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
