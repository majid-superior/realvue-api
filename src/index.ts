import { createApp } from './app';
import { env } from './config/env';
import { prisma } from './lib/prisma';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`realvue-api listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

let isShuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async (closeError) => {
    if (closeError) {
      console.error('Error closing HTTP server:', closeError);
    }

    try {
      await prisma.$disconnect();
      console.log('Database connection closed.');
      process.exit(closeError ? 1 : 0);
    } catch (disconnectError) {
      console.error('Error disconnecting Prisma client:', disconnectError);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
