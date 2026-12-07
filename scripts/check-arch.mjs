import { checkMonorepoArchitecture } from './lib/arch-checks.mjs';
import { MONOREPO_ROOT } from './lib/addons.mjs';

const { addons, totalSourceFiles, violations } = checkMonorepoArchitecture(MONOREPO_ROOT);

if (violations.length > 0) {
  console.error(`linear-addons architecture violations (${violations.length}):`);
  for (const v of violations) console.error(`  - ${v}`);
  process.exit(1);
}

console.log(
  `linear-addons architecture check passed (${addons.length} add-ons, ${totalSourceFiles} source files, 0 boundary violations, 0 cycles, 0 broken doc links).`,
);
