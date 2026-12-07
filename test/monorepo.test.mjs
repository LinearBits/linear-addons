import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { validateAddon } from '@linearbits/sdk/addon';
import { MONOREPO_ROOT, discoverAddons } from '../scripts/lib/addons.mjs';
import { checkMonorepoArchitecture, findImportCycles } from '../scripts/lib/arch-checks.mjs';
import { escapeHtml, renderHubHtml } from '../scripts/lib/preview-html.mjs';

test('discoverAddons finds all 3 add-on workspaces in deterministic sorted order', () => {
  const addons = discoverAddons(MONOREPO_ROOT);
  assert.deepEqual(
    addons.map((a) => a.slug),
    ['industry-packs', 'label-templates', 'locale-egypt'],
  );
  for (const a of addons) {
    assert.equal(a.packageName, `@linearbits/${a.slug}`);
    assert.match(a.version, /^\d+\.\d+\.\d+$/);
    assert.ok(a.targetModule.length > 0);
  }
});

test('renderHubHtml escapes untrusted characters and renders add-on cards', () => {
  assert.equal(
    escapeHtml('<script>"&"</script>'),
    '&lt;script&gt;&quot;&amp;&quot;&lt;/script&gt;',
  );
  const html = renderHubHtml(
    [
      {
        slug: 'locale-egypt',
        title: 'Demo <Add-on>',
        version: '1.0.2',
        targetModule: 'finance',
        packageName: '@linearbits/locale-egypt',
        description: 'A & B',
        homepage: 'https://github.com/LinearBits/linear-addons',
        dir: '/tmp/unused',
      },
    ],
    { hasPreviewPage: (_addon, file) => file === 'index.html' },
  );
  assert.match(html, /Demo &lt;Add-on&gt;/);
  assert.match(html, /A &amp; B/);
  assert.match(html, /href="\.\/locale-egypt\/index\.html#accounts"/);
});

test('findImportCycles detects directed cycles and ignores acyclic graphs', () => {
  const acyclic = new Map([
    ['a', ['b']],
    ['b', ['c']],
    ['c', []],
  ]);
  assert.deepEqual(findImportCycles(['a', 'b', 'c'], acyclic), []);

  const cyclic = new Map([
    ['a', ['b']],
    ['b', ['a']],
    ['c', []],
  ]);
  assert.equal(findImportCycles(['a', 'b', 'c'], cyclic).length, 1);
});

test('checkMonorepoArchitecture passes cleanly on linear-addons root', () => {
  const result = checkMonorepoArchitecture(MONOREPO_ROOT);
  assert.equal(result.addons.length, 3);
  assert.deepEqual(result.violations, []);
});

test('every compiled add-on satisfies the @linearbits/sdk/addon runtime contract', async () => {
  const addons = discoverAddons(MONOREPO_ROOT);
  for (const entry of addons) {
    const mod = await import(pathToFileURL(join(entry.dir, 'dist', 'addon.js')).href);
    const addon = mod.addon ?? mod.default;
    assert.ok(addon, `missing addon export in ${entry.relDir}`);
    assert.deepEqual(validateAddon(addon), { ok: true, errors: [] }, entry.relDir);
    assert.equal(addon.id, entry.slug, entry.relDir);
    assert.equal(addon.version, entry.version, entry.relDir);
    assert.equal(addon.targetModule, entry.targetModule, entry.relDir);
  }
});

test('checkMonorepoArchitecture detects metadata, dep, license, version, doc, boundary, host-leak, cross-addon, and cycle violations', () => {
  const fixture = mkdtempSync(join(tmpdir(), 'linear-addons-arch-'));
  try {
    writeFileSync(join(fixture, 'LICENSE'), 'AGPL-3.0-or-later\n');
    const alphaDir = join(fixture, 'addons', 'alpha');
    const betaDir = join(fixture, 'addons', 'beta');
    mkdirSync(join(alphaDir, 'src'), { recursive: true });
    mkdirSync(join(betaDir, 'src'), { recursive: true });

    writeFileSync(
      join(alphaDir, 'package.json'),
      JSON.stringify({
        name: '@linearbits/alpha',
        version: '1.0.0',
        sideEffects: false,
        linearbits: { kind: 'addon', targetModule: 'finance' },
        exports: { './addon': './dist/addon.js' },
        peerDependencies: { '@linearbits/sdk': '>=1.0.0' },
        repository: {
          type: 'git',
          url: 'git+https://github.com/LinearBits/linear-addons.git',
          directory: 'addons/alpha',
        },
        bugs: { url: 'https://github.com/LinearBits/linear-addons/issues' },
        devDependencies: { '@linearbits/sdk': 'file:dev-packs/sdk.tgz' },
      }),
    );
    writeFileSync(join(alphaDir, 'README.md'), 'See [missing](NO_SUCH_FILE.md).\n');
    writeFileSync(
      join(alphaDir, 'src', 'addon.ts'),
      "import { defineAddon } from '@linearbits/sdk/addon';\nexport const addon = defineAddon({ version: '0.9.0' });\n",
    );
    writeFileSync(
      join(alphaDir, 'src', 'a.ts'),
      "import './b.js';\nimport '@linearbits/beta';\nimport '@/shell/bad';\n",
    );
    writeFileSync(join(alphaDir, 'src', 'b.ts'), "import './a.js';\n");

    writeFileSync(
      join(betaDir, 'package.json'),
      JSON.stringify({
        name: '@linearbits/beta',
        version: '1.0.0',
        sideEffects: false,
        linearbits: { kind: 'addon', targetModule: 'erp' },
        exports: { './addon': './dist/addon.js' },
        peerDependencies: { '@linearbits/sdk': '>=1.0.0' },
        repository: {
          type: 'git',
          url: 'git+https://github.com/LinearBits/linear-addons.git',
          directory: 'addons/beta',
        },
        bugs: { url: 'https://github.com/LinearBits/linear-addons/issues' },
      }),
    );
    writeFileSync(join(betaDir, 'LICENSE'), 'AGPL-3.0-or-later\n');
    writeFileSync(
      join(betaDir, 'src', 'addon.ts'),
      "import { defineAddon } from '@linearbits/sdk/addon';\nexport const addon = defineAddon({ version: '1.0.0' });\n",
    );

    const { violations } = checkMonorepoArchitecture(fixture);
    assert.ok(violations.some((v) => v.includes('[deps]')), 'expected local file dep violation');
    assert.ok(violations.some((v) => v.includes('[license]')), 'expected missing LICENSE violation');
    assert.ok(violations.some((v) => v.includes('[version]')), 'expected version mismatch violation');
    assert.ok(violations.some((v) => v.includes('[docs]')), 'expected broken doc link violation');
    assert.ok(violations.some((v) => v.includes('[cross-addon]')), 'expected cross-addon violation');
    assert.ok(violations.some((v) => v.includes('[host-leak]')), 'expected host-leak violation');
    assert.ok(violations.some((v) => v.includes('[cycle]')), 'expected circular import violation');
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
