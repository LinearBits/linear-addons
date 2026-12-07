# Contributing to LinearBits Add-ons

Thank you for helping improve the LinearBits ERP & platform add-ons. Every PriceTag Studio template, regional localization table, and ERP industry starter pack in `packs/addons/` comes from this repository.

## Report a mistake

Open an issue with the **Add-on data error** template. Select the add-on, name the template ID, account code, tax rule, payroll bracket, or starter pack/bundle ID, explain what is wrong, and include a reference (statutory rule, accounting standard, or visual defect).

## Propose a change

1. Fork the repository and branch from `main`.
2. Install Node.js `24.19.0` or later (see `.nvmrc`).
3. Run `npm ci` at the repository root.
4. Edit sources under `addons/<slug>/`. Each add-on's `README.md` documents its domain rules and fixtures.
5. Run verification for the add-on you changed (or the full repository):
   - Single add-on: `npm run test -w @linearbits/<slug> && npm run pages:build -w @linearbits/<slug>`
   - Full repository: `npm run check`
   - Live local preview hub: `npm run preview`
6. Open a pull request that states what changed, why, and how you verified it.

## Ground rules

- Keep published template IDs, account codes, posting symbols, tax rule codes, and starter pack/bundle IDs stable. Existing workspaces and saved layouts depend on them.
- Keep add-ons pure data (`sideEffects: false`, `defineAddon` from `@linearbits/sdk/addon`): no standalone routes, network calls, or host internals (`@/`, `@erp/`, `@job/`).
- Keep every add-on's `src/addon.ts` version equal to its `package.json` version and `package-lock.json` entry. `npm run arch` enforces version and metadata parity.
- Never import across sibling add-ons under `addons/*` or commit per-add-on `dev-packs/` or `package-lock.json` files.
- LinearBits consumes pinned `.tgz` tarballs synced from this repository (`packs/addons/` in `linear-bits`), so changes reach users after a maintainer syncs and releases.

## License of contributions

By submitting a contribution you agree that it is licensed under the [GNU Affero General Public License v3.0 or later](LICENSE), the license of this repository.

## Conduct and security

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as described in [SECURITY.md](SECURITY.md), not in a public issue.
