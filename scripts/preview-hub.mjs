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
import { MONOREPO_ROOT, discoverAddons } from './lib/cli-helpers.mjs';

const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const HUB_DIR = join(MONOREPO_ROOT, 'preview');

const DISPLAY_TITLES = {
  'label-templates': 'PriceTag & Retail Label Templates',
  'locale-egypt': 'Egypt Localization (EGP)',
  'industry-packs': 'ERP Industry Starter Packs',
};

const QUICK_LINKS = {
  'label-templates': [
    ['Template Gallery', 'index.html'],
  ],
  'locale-egypt': [
    ['Overview', 'index.html'],
    ['Chart of Accounts', 'index.html#accounts'],
    ['Posting Map', 'index.html#posting'],
    ['VAT & Payroll', 'index.html#tax-payroll'],
  ],
  'industry-packs': [
    ['Overview', 'index.html'],
    ['Starter Packs', 'index.html#packs'],
    ['Bundles & Rules', 'index.html#bundles'],
  ],
};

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

function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderHubHtml(addons) {
  const cards = addons
    .map((addon) => {
      const title = DISPLAY_TITLES[addon.slug] ?? addon.slug;
      const hasPreview = existsSync(join(addon.dir, 'preview', 'index.html'));
      const configuredLinks = QUICK_LINKS[addon.slug] ?? [['Preview', 'index.html']];
      const quickLinks = configuredLinks
        .filter(([, target]) => existsSync(join(addon.dir, 'preview', target.split('#')[0])))
        .map(
          ([label, target]) =>
            `<a class="pill" href="./${encodeURIComponent(addon.slug)}/${target}">${escapeHtml(label)}</a>`,
        )
        .join('\n          ');

      return `      <article class="card">
        <div class="card-head">
          <h2>${
            hasPreview
              ? `<a href="./${encodeURIComponent(addon.slug)}/index.html">${escapeHtml(title)}</a>`
              : escapeHtml(title)
          }</h2>
          <span class="meta">v${escapeHtml(addon.version)} · target: ${escapeHtml(addon.targetModule)}</span>
        </div>
        <p class="pkg"><code>${escapeHtml(addon.packageName)}</code></p>
        <p class="desc">${escapeHtml(addon.description)}</p>
        <div class="pills">
          ${quickLinks}
        </div>
        <div class="card-foot">
          ${
            hasPreview
              ? `<a class="primary" href="./${encodeURIComponent(addon.slug)}/index.html">Open Preview →</a>`
              : `<span class="meta">No static preview</span>`
          }
          <a class="secondary" href="${escapeHtml(addon.homepage)}" target="_blank" rel="noreferrer">README ↗</a>
        </div>
      </article>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>LinearBits Add-ons — Preview Hub</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f8fafc;
      --surface: #ffffff;
      --border: #e2e8f0;
      --text: #0f172a;
      --muted: #475569;
      --accent: #0f766e;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #0b1120;
        --surface: #111827;
        --border: #1e293b;
        --text: #f8fafc;
        --muted: #94a3b8;
        --accent: #2dd4bf;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
    }
    main { max-width: 1120px; margin: 0 auto; padding: 2.5rem 1.25rem 4rem; }
    header { margin-bottom: 2rem; }
    header h1 { margin: 0 0 0.5rem; font-size: clamp(1.75rem, 3vw, 2.35rem); letter-spacing: -0.02em; }
    header p { margin: 0; color: var(--muted); max-width: 72ch; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 1.25rem;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }
    .card-head { display: flex; justify-content: space-between; align-items: baseline; gap: 0.75rem; flex-wrap: wrap; }
    .card-head h2 { margin: 0; font-size: 1.15rem; }
    .card-head h2 a { color: inherit; text-decoration: none; }
    .card-head h2 a:hover { color: var(--accent); }
    .meta { font-size: 0.78rem; color: var(--muted); white-space: nowrap; }
    .pkg { margin: 0; font-size: 0.82rem; color: var(--muted); }
    .desc { margin: 0; font-size: 0.92rem; color: var(--text); flex: 1; }
    .pills { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .pill {
      font-size: 0.76rem;
      padding: 0.22rem 0.55rem;
      border-radius: 999px;
      border: 1px solid var(--border);
      color: var(--text);
      text-decoration: none;
    }
    .pill:hover { border-color: var(--accent); color: var(--accent); }
    .card-foot { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; padding-top: 0.4rem; border-top: 1px solid var(--border); font-size: 0.88rem; }
    .primary { color: var(--accent); font-weight: 600; text-decoration: none; }
    .secondary { color: var(--muted); text-decoration: none; }
    .primary:hover, .secondary:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>LinearBits Add-ons — Preview Hub</h1>
      <p>Static galleries and data catalogs built from <code>linear-addons</code> (${addons.length} add-ons).</p>
    </header>
    <section class="grid">
${cards}
    </section>
  </main>
</body>
</html>
`;
}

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
    if (!absPath.startsWith(HUB_DIR)) {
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
  console.error(`Usage: node scripts/preview-hub.mjs [build|preview] [--port <port>]`);
  process.exit(1);
}
