<div align="center">

# LinearBits Add-ons

**Open-source LinearBits ERP & platform add-on packs in one npm workspaces monorepo — PriceTag Studio label templates, Egypt localization (CoA, VAT & payroll), and ERP industry starter packs.**

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-2563eb)](LICENSE)
![3 add-ons](https://img.shields.io/badge/add--ons-3-0ea5e9)
![Node 24.19+](https://img.shields.io/badge/node-%3E%3D24.19.0-16a34a)

[Add-ons](#add-ons) · [Quick Start](#quick-start) · [Workspace Commands](#workspace-commands) · [Repository Architecture](#repository-architecture) · [Contributing](CONTRIBUTING.md)

</div>

## Add-ons

Each directory under `addons/` is an independently versioned `@linearbits/*` npm package implementing `@linearbits/sdk/addon` (`defineAddon`, `linearbits.kind = "addon"`) with zero runtime side effects or standalone routes.

| Add-on | Package | Version | Target module | Kind | Source |
| --- | --- | --- | --- | --- | --- |
| **Label Templates** | `@linearbits/label-templates` | `1.1.1` | `price-tags` | `templates` | [`addons/label-templates`](addons/label-templates/README.md) |
| **Egypt Localization (EGP)** | `@linearbits/locale-egypt` | `1.0.2` | `finance` | `locale` | [`addons/locale-egypt`](addons/locale-egypt/README.md) |
| **ERP Industry Starter Packs** | `@linearbits/industry-packs` | `1.0.2` | `erp` | `industry-preset` | [`addons/industry-packs`](addons/industry-packs/README.md) |

## Quick Start

```bash
git clone https://github.com/LinearBits/linear-addons.git
cd linear-addons
npm ci
```

Run the full verification suite (architecture boundaries, TypeScript checks, unit & contract tests, and static preview hub):

```bash
npm run check
```

Build and browse all 3 add-ons in one local preview hub (including the full PriceTag SVG gallery, Egypt CoA/VAT/payroll catalog, and ERP industry starter packs browser):

```bash
npm run preview
```

## Workspace Commands

Run commands across the whole monorepo from the root, or scope any command to one add-on with `-w @linearbits/<slug>`:

| Command | What it runs |
| --- | --- |
| `npm run arch` | Enforces package metadata, `linearbits.kind = "addon"`, version parity (`package.json`, `package-lock.json`, `src/addon.ts`), `LICENSE` parity, zero cross-add-on imports, and zero circular imports (`scripts/check-arch.mjs`). |
| `npm run typecheck` | Runs `tsc --noEmit` across every add-on workspace. |
| `npm run build` | Compiles TypeScript declarations/ESM outputs and emits compiled JSON artifacts (`dist/locale.json`, `dist/packs.json`). |
| `npm test` | Runs every add-on's test suite (`node --test`) plus the root monorepo tooling & `@linearbits/sdk/addon` contract tests (`npm run test:monorepo`). |
| `npm run pages:build` | Builds every add-on's static `preview/` site plus the unified hub at `preview/index.html`. |
| `npm run preview` | Builds and serves the unified preview hub locally at `http://127.0.0.1:4173/`. |
| `npm run pack:tarballs` | Builds and packs all `@linearbits/*.tgz` add-on tarballs (pass `-- --out <dir>` to customize output, used by `linear-bits`'s `npm run workspace:sync`). |
| `npm run check` | Runs `arch`, `typecheck`, `test`, and `pages:build` end to end. |

### Single-add-on examples

```bash
npm run test -w @linearbits/label-templates
npm run build -w @linearbits/locale-egypt
npm run pages:build -w @linearbits/industry-packs
npm run pack:tarballs -- --only locale-egypt
```

## Repository Architecture

```text
linear-addons/
├── addons/
│   ├── industry-packs/   # @linearbits/industry-packs (ERP starter packs & bundles)
│   ├── label-templates/  # @linearbits/label-templates (PriceTag Studio templates + SVG gallery)
│   └── locale-egypt/     # @linearbits/locale-egypt (Egypt bilingual CoA, VAT & payroll)
├── dev-packs/            # Vendored @linearbits/sdk & @linearbits/design tarballs
├── scripts/
│   ├── lib/
│   │   ├── addons.mjs
│   │   ├── arch-checks.mjs
│   │   ├── import-graph.mjs
│   │   └── preview-html.mjs
│   ├── check-arch.mjs
│   ├── pack-tarballs.mjs
│   └── preview-hub.mjs
├── test/
│   └── monorepo.test.mjs
└── tsconfig.base.json
```

### Integration with `linear-bits`

`linear-bits` registers this repository in `scripts/workspace/manifest.json` under `id: "linear-addons"` with `packWorkspaces` covering all add-on packages pinned under `packs/addons/`. From the sibling `linear-bits` checkout:

```bash
npm run workspace:sync -- --only linear-addons
npm run workspace:verify -- --only linear-addons --check-sync
```

To scaffold a new add-on directly into `linear-addons/addons/<id>`, run from `linear-bits`:

```bash
npm --prefix web run new-addon -- <addon-id> "Display Title" --target <module-id> --kind <templates|locale|industry-preset>
```

## License

Licensed under the [GNU Affero General Public License v3.0 or later](LICENSE).
