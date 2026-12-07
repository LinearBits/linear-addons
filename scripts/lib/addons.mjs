import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MONOREPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export const DISPLAY_TITLES = {
  'label-templates': 'PriceTag & Retail Label Templates',
  'locale-egypt': 'Egypt Localization (EGP)',
  'industry-packs': 'ERP Industry Starter Packs',
};

/**
 * Dynamically discovers every add-on workspace under `addons/<slug>/`.
 */
export function discoverAddons(rootDir = MONOREPO_ROOT) {
  const addonsDir = join(rootDir, 'addons');
  if (!existsSync(addonsDir)) return [];

  const entries = readdirSync(addonsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.') && !entry.name.startsWith('_'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'));

  return entries
    .map((slug) => {
      const dir = join(addonsDir, slug);
      const pkgPath = join(dir, 'package.json');
      if (!existsSync(pkgPath)) return null;
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
      return {
        slug,
        title: DISPLAY_TITLES[slug] ?? slug,
        dir,
        relDir: `addons/${slug}`,
        packageName: pkg.name,
        version: pkg.version,
        description: pkg.description ?? '',
        targetModule: pkg.linearbits?.targetModule ?? '',
        homepage:
          pkg.homepage ??
          `https://github.com/LinearBits/linear-addons/tree/main/addons/${slug}#readme`,
        pkg,
      };
    })
    .filter(Boolean);
}
