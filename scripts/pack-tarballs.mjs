import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { MONOREPO_ROOT, discoverAddons } from './lib/cli-helpers.mjs';

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    only: { type: 'string', multiple: true },
  },
});

const outDir = resolve(MONOREPO_ROOT, values.out?.trim() || '.local/tarballs');
mkdirSync(outDir, { recursive: true });

const onlySet = new Set(
  (values.only ?? [])
    .flatMap((v) => v.split(','))
    .map((v) => v.trim())
    .filter(Boolean),
);

const allAddons = discoverAddons(MONOREPO_ROOT);
const selected =
  onlySet.size === 0
    ? allAddons
    : allAddons.filter((a) => onlySet.has(a.slug) || onlySet.has(a.packageName));

if (selected.length === 0) {
  console.error(`No matching add-on workspaces found for: ${[...onlySet].join(', ')}`);
  process.exit(1);
}

const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

for (const addon of selected) {
  if (addon.pkg.scripts?.build) {
    execFileSync(npmBin, ['run', 'build', '-w', addon.packageName], {
      cwd: MONOREPO_ROOT,
      stdio: 'inherit',
    });
  }
  execFileSync(
    npmBin,
    ['pack', '--workspace', addon.packageName, '--pack-destination', outDir],
    { cwd: MONOREPO_ROOT, stdio: 'inherit' },
  );
}

console.log(`✓ Packed ${selected.length} add-on tarball(s) into ${outDir}`);
