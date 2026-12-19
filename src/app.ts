import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { businessRouter } from './modules/business/business.routes';
import { welcomeHandler } from './modules/status/welcome';

export function createApp(): express.Express {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || origin === env.CORS_ORIGIN) {
          callback(null, true);
          return;
        }

        if (env.NODE_ENV !== 'production') {
          try {
            const hostname = new URL(origin).hostname;
            if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]') {
              callback(null, true);
              return;
            }
          } catch {
            // Invalid origins are rejected below.
          }
        }

        callback(new Error(`Origin is not allowed by CORS: ${origin}`));
      },
      credentials: true,
    }),
  );
  app.use(express.json());
  app.use(cookieParser());
  app.use('/uploads', express.static(path.resolve(env.UPLOAD_DIR)));

  app.get('/', welcomeHandler);

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/business', businessRouter);

  app.use((_req, res) => {
    res.status(404).json({ message: 'Route not found' });
  });

  app.use(errorHandler);

  return app;
}
