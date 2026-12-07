// Local offline static server for Meadow Cup: Foxes vs Herons (Node 22+ stdlib only).
// Usage: node serve.ts [--port 8080]

import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME_ROOT = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function parsePort(argv: string[], fallback: number): number {
  const flagIdx = argv.indexOf('--port');
  if (flagIdx === -1) return fallback;
  const candidate = Number(argv[flagIdx + 1]);
  return Number.isInteger(candidate) && candidate >= 1 && candidate <= 65535 ? candidate : fallback;
}

function handleRequest(req: IncomingMessage, res: ServerResponse): void {
  const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
  let reqPath: string;
  try {
    reqPath = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Bad request');
    return;
  }

  if (reqPath.endsWith('/')) {
    reqPath += 'index.html';
  }

  const target = resolve(join(GAME_ROOT, normalize(reqPath)));
  if (target !== GAME_ROOT && !target.startsWith(GAME_ROOT + sep)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  let fileSize = 0;
  try {
    const st = statSync(target);
    if (!st.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    fileSize = st.size;
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }

  const mime = CONTENT_TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': mime,
    'content-length': fileSize,
    'cache-control': 'no-store',
  });
  createReadStream(target).pipe(res);
}

const port = parsePort(process.argv.slice(2), 8080);
const server = createServer(handleRequest);
server.listen(port, '127.0.0.1', () => {
  console.log(`Meadow Cup serving game/ at http://localhost:${port}`);
});
