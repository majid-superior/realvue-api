import type { Request, Response } from 'express';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatUptime(seconds: number): string {
  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  parts.push(`${secs}s`);
  return parts.join(' ');
}

function getDatabaseProvider(): string {
  const scheme = env.DATABASE_URL.split(':')[0]?.toLowerCase() ?? 'unknown';
  if (scheme.startsWith('postgres')) return 'PostgreSQL';
  if (scheme === 'file' || scheme === 'sqlite') return 'SQLite';
  if (scheme === 'mysql') return 'MySQL';
  return scheme;
}

interface DatabaseStatus {
  connected: boolean;
  provider: string;
  latencyMs: number;
  error?: string;
}

async function checkDatabase(): Promise<DatabaseStatus> {
  const provider = getDatabaseProvider();
  const startedAt = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      connected: true,
      provider,
      latencyMs: Date.now() - startedAt,
    };
  } catch (error) {
    const rawMessage = error instanceof Error ? error.message : 'Unable to reach database';
    const firstLine = rawMessage.split('\n').find((line) => line.trim().length > 0) ?? rawMessage;
    return {
      connected: false,
      provider,
      latencyMs: Date.now() - startedAt,
      error: firstLine.trim().slice(0, 180),
    };
  }
}

export async function welcomeHandler(_req: Request, res: Response): Promise<void> {
  const db = await checkDatabase();
  const uptime = formatUptime(process.uptime());
  const timestamp = new Date().toISOString();

  const dbBadgeClass = db.connected ? 'badge-ok' : 'badge-err';
  const dbBadgeLabel = db.connected ? 'Connected' : 'Disconnected';
  const dbErrorRow =
    !db.connected && db.error
      ? `<div class="error-box">${escapeHtml(db.error)}</div>`
      : '';

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>realvue-api</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #0b1120;
        --card: #111827;
        --border: #1f2937;
        --text: #f3f4f6;
        --muted: #9ca3af;
        --ok-bg: rgba(16, 185, 129, 0.14);
        --ok-text: #34d399;
        --ok-border: rgba(16, 185, 129, 0.35);
        --err-bg: rgba(239, 68, 68, 0.14);
        --err-text: #f87171;
        --err-border: rgba(239, 68, 68, 0.35);
        --accent: #60a5fa;
      }

      * {
        box-sizing: border-box;
      }

      body {
        margin: 0;
        min-height: 100vh;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Inter, sans-serif;
        background: radial-gradient(circle at top, #172554 0%, var(--bg) 55%);
        color: var(--text);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
      }

      .container {
        width: 100%;
        max-width: 720px;
      }

      header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        margin-bottom: 24px;
      }

      h1 {
        margin: 0;
        font-size: 1.75rem;
        letter-spacing: -0.02em;
      }

      .subtitle {
        margin: 6px 0 0;
        color: var(--muted);
        font-size: 0.95rem;
      }

      .badge {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 0.85rem;
        font-weight: 600;
        white-space: nowrap;
      }

      .badge::before {
        content: '';
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: currentColor;
      }

      .badge-ok {
        background: var(--ok-bg);
        color: var(--ok-text);
        border: 1px solid var(--ok-border);
      }

      .badge-err {
        background: var(--err-bg);
        color: var(--err-text);
        border: 1px solid var(--err-border);
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 16px;
        margin-bottom: 16px;
      }

      .card {
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 20px;
      }

      .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 16px;
      }

      .card h2 {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }

      dl {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 10px 16px;
        font-size: 0.9rem;
      }

      dt {
        color: var(--muted);
      }

      dd {
        margin: 0;
        text-align: right;
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.85rem;
      }

      .error-box {
        margin-top: 14px;
        padding: 10px 12px;
        border-radius: 8px;
        background: var(--err-bg);
        border: 1px solid var(--err-border);
        color: var(--err-text);
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.8rem;
        word-break: break-word;
      }

      .endpoints {
        list-style: none;
        padding: 0;
        margin: 0;
        display: grid;
        gap: 8px;
      }

      .endpoints li {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 0.88rem;
        padding: 8px 10px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.02);
        border: 1px solid var(--border);
      }

      .method {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.75rem;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 5px;
        min-width: 48px;
        text-align: center;
      }

      .method-get {
        background: rgba(16, 185, 129, 0.16);
        color: #34d399;
      }

      .method-post {
        background: rgba(96, 165, 250, 0.16);
        color: #60a5fa;
      }

      code {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.85rem;
      }

      a {
        color: var(--accent);
        text-decoration: none;
      }

      a:hover {
        text-decoration: underline;
      }

      .desc {
        margin-left: auto;
        color: var(--muted);
        font-size: 0.8rem;
      }

      footer {
        margin-top: 16px;
        text-align: center;
        color: var(--muted);
        font-size: 0.8rem;
      }
    </style>
  </head>
  <body>
    <main class="container">
      <header>
        <div>
          <h1>realvue-api</h1>
          <p class="subtitle">Authentication API server for the realvue React frontend</p>
        </div>
        <span class="badge badge-ok">Server Running</span>
      </header>

      <section class="grid">
        <div class="card">
          <div class="card-header">
            <h2>Server Info</h2>
          </div>
          <dl>
            <dt>Environment</dt>
            <dd>${escapeHtml(env.NODE_ENV)}</dd>
            <dt>Port</dt>
            <dd>${env.PORT}</dd>
            <dt>Node.js</dt>
            <dd>${escapeHtml(process.version)}</dd>
            <dt>Uptime</dt>
            <dd>${escapeHtml(uptime)}</dd>
            <dt>CORS Origin</dt>
            <dd>${escapeHtml(env.CORS_ORIGIN)}</dd>
          </dl>
        </div>

        <div class="card">
          <div class="card-header">
            <h2>Database</h2>
            <span class="badge ${dbBadgeClass}">${dbBadgeLabel}</span>
          </div>
          <dl>
            <dt>Provider</dt>
            <dd>${escapeHtml(db.provider)}</dd>
            <dt>Status</dt>
            <dd>${db.connected ? 'Reachable' : 'Unreachable'}</dd>
            <dt>Latency</dt>
            <dd>${db.latencyMs} ms</dd>
          </dl>
          ${dbErrorRow}
        </div>
      </section>

      <section class="card">
        <div class="card-header">
          <h2>Endpoints</h2>
        </div>
        <ul class="endpoints">
          <li>
            <span class="method method-get">GET</span>
            <a href="/api/health"><code>/api/health</code></a>
            <span class="desc">Health check</span>
          </li>
          <li>
            <span class="method method-post">POST</span>
            <code>/api/auth/register</code>
            <span class="desc">Register a new user</span>
          </li>
          <li>
            <span class="method method-post">POST</span>
            <code>/api/auth/login</code>
            <span class="desc">Authenticate user</span>
          </li>
          <li>
            <span class="method method-get">GET</span>
            <code>/api/business/me</code>
            <span class="desc">Get current user business</span>
          </li>
          <li>
            <span class="method method-post">PUT</span>
            <code>/api/business</code>
            <span class="desc">Update business details</span>
          </li>
          <li>
            <span class="method method-post">POST</span>
            <code>/api/business/qr</code>
            <span class="desc">Regenerate business QR code</span>
          </li>
        </ul>
      </section>

      <footer>Checked at ${escapeHtml(timestamp)}</footer>
    </main>
  </body>
</html>`;

  res.status(200).type('html').send(html);
}
