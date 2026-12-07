import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { MONOREPO_ROOT, discoverAddons } from './lib/addons.mjs';
import { renderHubHtml } from './lib/preview-html.mjs';

const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const HUB_DIR = join(MONOREPO_ROOT, 'preview');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

export function buildPreviewHub() {
  const addons = discoverAddons(MONOREPO_ROOT);
  for (const addon of addons) {
    if (!addon.pkg.scripts?.['pages:build']) continue;
    console.log(`\n=== [${addon.packageName}] pages:build ===`);
    execFileSync(npmBin, ['run', 'pages:build', '-w', addon.packageName], {
      cwd: MONOREPO_ROOT,
      stdio: 'inherit',
    });
  }

  rmSync(HUB_DIR, { recursive: true, force: true });
  mkdirSync(HUB_DIR, { recursive: true });
  for (const addon of addons) {
    const srcPreview = join(addon.dir, 'preview');
    if (existsSync(srcPreview)) {
      cpSync(srcPreview, join(HUB_DIR, addon.slug), { recursive: true });
    }
  }
  writeFileSync(join(HUB_DIR, 'index.html'), renderHubHtml(addons), 'utf8');
  console.log(`\n✓ Built unified preview hub for ${addons.length} add-ons at ${HUB_DIR}`);
}

function servePreviewHub(port) {
  if (!existsSync(join(HUB_DIR, 'index.html'))) {
    buildPreviewHub();
  }
  const server = createServer((req, res) => {
    const rawPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
    const cleanPath = rawPath === '/' ? '/index.html' : rawPath;
    let absPath = resolve(HUB_DIR, `.${cleanPath}`);
    if (absPath !== HUB_DIR && !absPath.startsWith(`${HUB_DIR}/`)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }
    if (existsSync(absPath) && statSync(absPath).isDirectory()) {
      absPath = join(absPath, 'index.html');
    }
    if (!existsSync(absPath) || !statSync(absPath).isFile()) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const contentType = MIME_TYPES[extname(absPath).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(readFileSync(absPath));
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`LinearBits Add-ons Preview Hub listening at http://127.0.0.1:${port}/`);
  });
}

const mode = process.argv[2] ?? 'build';
if (mode === 'build') {
  buildPreviewHub();
} else if (mode === 'preview') {
  const portIndex = process.argv.indexOf('--port');
  const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) || 4173 : 4173;
  buildPreviewHub();
  servePreviewHub(port);
} else {
  console.error('Usage: node scripts/preview-hub.mjs [build|preview] [--port <port>]');
  process.exit(1);
}
