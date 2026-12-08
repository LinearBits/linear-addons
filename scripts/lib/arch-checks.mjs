import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  extractSpecifiers,
  findImportCycles,
  packageBaseName,
  resolveLocalImport,
  toPosix,
  walkSources,
} from '@linearbits/arch-tools/graph';
import {
  checkMarkdownLinks,
  checkMemberMetadata,
  checkRootScriptLoc,
  isProhibitedHostImport,
} from '@linearbits/arch-tools/monorepo';
import { discoverAddons } from './addons.mjs';

export { extractSpecifiers, findImportCycles };

const EXPECTED_REPO_URL = 'git+https://github.com/LinearBits/linear-addons.git';
const EXPECTED_BUGS_URL = 'https://github.com/LinearBits/linear-addons/issues';
const MAX_ROOT_SCRIPT_LOC = 300;

function extractAddonVersion(addonTsSource) {
  const constMatch = addonTsSource.match(/\bexport\s+const\s+version\s*=\s*['"]([^'"]+)['"]/);
  if (constMatch) return constMatch[1];
  const fieldMatch = addonTsSource.match(/\bversion\s*:\s*['"]([^'"]+)['"]/);
  return fieldMatch ? fieldMatch[1] : null;
}

function checkAddonMetadata(addon, { rootLicense, lockfile, violations }) {
  const { slug, dir, relDir, version } = addon;
  checkMemberMetadata(addon, {
    expectedName: `@linearbits/${slug}`,
    expectedKind: 'addon',
    expectedTargetModulePattern: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    expectedSideEffects: false,
    expectedExports: ['./addon'],
    requiredPeerDeps: ['@linearbits/sdk'],
    expectedRepoUrl: EXPECTED_REPO_URL,
    expectedBugsUrl: EXPECTED_BUGS_URL,
    rootLicense,
    lockfile,
    violations,
  });

  const addonTsPath = join(dir, 'src', 'addon.ts');
  if (!existsSync(addonTsPath)) {
    violations.push(`[contract] ${relDir}/src/addon.ts missing`);
    return;
  }
  const addonSrc = readFileSync(addonTsPath, 'utf8');
  if (!addonSrc.includes('defineAddon')) {
    violations.push(`[contract] ${relDir}/src/addon.ts must call defineAddon(...)`);
  }
  const declaredVersion = extractAddonVersion(addonSrc);
  if (declaredVersion !== version) {
    violations.push(
      `[version] ${relDir}/src/addon.ts version (${declaredVersion ?? 'missing'}) does not match package.json (${version})`,
    );
  }
}

function checkAddonImports(rootDir, addon, siblingPackageNames, violations) {
  const { dir, relDir, packageName } = addon;
  const srcFiles = walkSources(join(dir, 'src'));
  const relByFull = new Map(srcFiles.map((f) => [f, toPosix(relative(rootDir, f))]));
  const relFiles = [...relByFull.values()];
  const adj = new Map(relFiles.map((r) => [r, []]));

  for (const file of srcFiles) {
    const fromRel = relByFull.get(file);
    for (const spec of extractSpecifiers(readFileSync(file, 'utf8'))) {
      if (spec.startsWith('./') || spec.startsWith('../')) {
        const resolved = resolveLocalImport(file, spec, dir);
        if (resolved.escapesBoundary) {
          violations.push(`[boundary] ${fromRel} escapes add-on directory ${relDir}: '${spec}'`);
        } else if (resolved.unresolved) {
          violations.push(`[resolve] ${fromRel}: unresolved local import '${spec}'`);
        } else if (!resolved.nonSource && resolved.path) {
          const targetRel = relByFull.get(resolved.path);
          if (targetRel) adj.get(fromRel).push(targetRel);
        }
        continue;
      }

      if (isProhibitedHostImport(spec)) {
        violations.push(`[host-leak] ${fromRel} imports prohibited host module '${spec}'`);
      } else {
        const pkgBase = packageBaseName(spec);
        if (siblingPackageNames.has(pkgBase) && pkgBase !== packageName) {
          violations.push(`[cross-addon] ${fromRel} imports sibling add-on '${spec}'`);
        }
      }
    }
  }

  for (const comp of findImportCycles(relFiles, adj)) {
    violations.push(`[cycle] circular import in ${relDir}: ${comp.join(' -> ')} -> ${comp[0]}`);
  }

  for (const extraDir of ['scripts', 'test']) {
    for (const file of walkSources(join(dir, extraDir))) {
      const fromRel = toPosix(relative(rootDir, file));
      for (const spec of extractSpecifiers(readFileSync(file, 'utf8'))) {
        if (isProhibitedHostImport(spec)) {
          violations.push(`[host-leak] ${fromRel} imports prohibited host module '${spec}'`);
        } else {
          const pkgBase = packageBaseName(spec);
          if (siblingPackageNames.has(pkgBase) && pkgBase !== packageName) {
            violations.push(`[cross-addon] ${fromRel} imports sibling add-on '${spec}'`);
          }
        }
      }
    }
  }

  return srcFiles.length;
}

export function checkMonorepoArchitecture(rootDir) {
  const violations = [];
  const addons = discoverAddons(rootDir);
  if (addons.length === 0) {
    violations.push('[workspace] no add-on packages discovered under addons/*');
  }

  const siblingPackageNames = new Set(addons.map((a) => a.packageName));
  const rootLicensePath = join(rootDir, 'LICENSE');
  const rootLicense = existsSync(rootLicensePath) ? readFileSync(rootLicensePath) : null;
  if (!rootLicense) {
    violations.push('[license] missing root LICENSE');
  }

  const lockPath = join(rootDir, 'package-lock.json');
  const lockfile = existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf8')) : null;

  checkMarkdownLinks(rootDir, 'README.md', violations);
  checkMarkdownLinks(rootDir, 'CONTRIBUTING.md', violations);
  checkRootScriptLoc(rootDir, { maxLoc: MAX_ROOT_SCRIPT_LOC, violations });

  let totalSourceFiles = 0;
  for (const addon of addons) {
    checkAddonMetadata(addon, { rootLicense, lockfile, violations });
    checkMarkdownLinks(rootDir, `${addon.relDir}/README.md`, violations);
    totalSourceFiles += checkAddonImports(rootDir, addon, siblingPackageNames, violations);
  }

  return { addons, totalSourceFiles, violations };
}
