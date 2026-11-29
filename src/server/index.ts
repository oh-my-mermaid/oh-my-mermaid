import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './api.js';
import { addSSEClient, startWatcher } from './watcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function readViewerCss(cwd: string = process.cwd()): string | null {
  const cssPath = path.join(cwd, '.omm', 'viewer.css');
  if (!fs.existsSync(cssPath)) return null;
  try {
    return fs.readFileSync(cssPath, 'utf-8');
  } catch (err) {
    process.stderr.write(`warning: could not read .omm/viewer.css: ${(err as Error).message}\n`);
    return null;
  }
}

function getViewerHtml(): string {
  // Try dist/ first, then src/server/ for dev
  const candidates = [
    path.join(__dirname, 'viewer.html'),
    path.join(__dirname, '..', 'server', 'viewer.html'),
    path.join(__dirname, '..', 'src', 'server', 'viewer.html'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, 'utf-8');
    }
  }
  return '<html><body><h1>viewer.html not found</h1></body></html>';
}

const MAX_PORT_RETRIES = 20;

export function startServer(port: number, attempt: number = 0): void {
  startWatcher();

  const server = http.createServer((req, res) => {
    const host = req.headers.host || `127.0.0.1:${port}`;
    const url = new URL(req.url || '/', `http://${host}`);

    // SSE endpoint
    if (url.pathname === '/events') {
      addSSEClient(res);
      return;
    }

    // API endpoints
    if (url.pathname.startsWith('/api/')) {
      if (handleApi(req, res)) return;
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'not found' }));
      return;
    }

    if (url.pathname === '/viewer.css') {
      const css = readViewerCss();
      if (css === null) {
        res.writeHead(204);
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(css);
      return;
    }

    // Serve viewer HTML
    if (url.pathname === '/' || url.pathname === '/index.html') {
      let html = getViewerHtml();
      const projectName = path.basename(process.cwd());
      const safeName = JSON.stringify(projectName).replace(/</g, '\\u003c');
      html = html.replace('</head>', `<script>window.__projectName=${safeName};</script>\n</head>`);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
      return;
    }

    res.writeHead(404);
    res.end('Not Found');
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE' && attempt < MAX_PORT_RETRIES && port < 65535) {
      process.stderr.write(`Port ${port} in use, trying ${port + 1}...\n`);
      server.close();
      startServer(port + 1, attempt + 1);
    } else {
      throw err;
    }
  });

  server.listen(port, '127.0.0.1', () => {
    process.stderr.write(`oh-my-mermaid viewer running at http://localhost:${port}\n`);
  });
}
