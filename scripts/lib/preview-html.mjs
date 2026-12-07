import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { DISPLAY_TITLES } from './addons.mjs';

const QUICK_LINKS = {
  'label-templates': [['Template Gallery', 'index.html']],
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

export function escapeHtml(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function renderHubHtml(
  addons,
  { hasPreviewPage = (addon, file) => existsSync(join(addon.dir, 'preview', file)) } = {},
) {
  const cards = addons
    .map((addon) => {
      const title = addon.title ?? DISPLAY_TITLES[addon.slug] ?? addon.slug;
      const hasPreview = hasPreviewPage(addon, 'index.html');
      const configuredLinks = QUICK_LINKS[addon.slug] ?? [['Preview', 'index.html']];
      const quickLinks = configuredLinks
        .filter(([, target]) => hasPreviewPage(addon, target.split('#')[0]))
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
              : '<span class="meta">No static preview</span>'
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
