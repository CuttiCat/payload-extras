# @cutticat/payload-extras structure

> File and directory organization of `@cutticat/payload-extras`

## Contents

- [Overview](#overview)
- [Root directory](#root-directory)
- [Configuration](#configuration)

## Overview

Helpers for relationship and upload fields and the KV store of Payload CMS, an ESM TypeScript
library built with [tsdown](https://tsdown.dev/). Source lives in `lib/`, tests in `tests/`, build
output in `dist/`. `payload` is a peer dependency used for types only; runtime dependencies are
`mime` and the types-only `@cutticat/types`. Tests run the KV helpers on Payload's
`InMemoryKVAdapter`.

## Root directory

- `payload-extras/`
  - `lib/` — Library source code
    - `index.ts` — public entry, star barrel
    - `kv.ts` — `setValues`, `getValues`, `deleteKeys`, `keysWhere`, `keysStartingWith`,
      `keysMatching`, `RunOnceResult`, `runOnce`
    - `relations.ts` — `Relation`, `RelationId`, `isPopulatedRelation`, `populatedRelation`,
      `relationId`
    - `media.ts` — `UploadDoc`, `UploadWithUrl`, `mimeTypeOf`, `hasMimeType`, `hasUrl`,
      `renderableImage`, `webRasterImage`, `webRasterMimeTypes`
  - `tests/` — Tests (Node.js test runner, native type stripping); each file also holds
    compile-time cases (`AssertEqual`, `@ts-expect-error`) checked by `tsc` in `pnpm run test`
  - `documents/` — Documentation
  - `dist/` — Build artifacts (generated, not committed)
  - `package.json`
  - `tsconfig.json`
  - `tsconfig.build.json`
  - `tsdown.config.ts`
  - `biome.json`
  - `gitflic-ci.yaml`
  - `pnpm-workspace.yaml`
  - `.markdownlint.json`
  - `.editorconfig`
  - `.gitignore`
  - `.gitattributes`
  - `.husky/` — git hooks (`pre-commit`, `pre-push`), installed by `pnpm install`
  - `.vscode/`
    - `settings.json` — shared editor settings
    - `extensions.json` — recommended VS Code extensions
  - `LICENSE.txt`
  - `README.md`

## Configuration

- **package.json** `imports` — subpath import `#/*` → `./lib/*`; tests import
  the code under test through it
- **package.json** `exports` — a single `./dist/index.js`; TypeScript finds
  `index.d.ts` next to it
- **tsconfig.json** — TypeScript 7 for `lib/` and `tests/`; `.ts` import
  extensions and erasable syntax only, so Node.js runs the sources as is;
  `lib` matches the `engines.node` floor and moves with it
- **tsconfig.build.json** — extends tsconfig, `lib/` only, with
  `isolatedDeclarations` for the production build
- **tsdown.config.ts** — entry `lib/index.ts`, output `dist/` one file per module (`unbundle`),
  ESM + `.d.ts`
- **package.json** `sideEffects: false` — together with `unbundle`, lets an app bundler drop
  `media.js` and the `mime` table when only the relationship helpers are imported
- **biome.json** — lint, format and import order (Markdown formatter off); the rules it
  enforces are listed in [STYLE_GUIDE.md](STYLE_GUIDE.md#checked-by-tools)
- **pnpm-workspace.yaml** — pnpm settings: the build script of `esbuild` (from `payload`) and
  tsdown agent skills are denied; `@cutticat/*` skips the one-day `minimumReleaseAge` delay,
  since our own CI publishes it
- **.markdownlint.json** — Markdown line length **100** (MD013); see
  [STYLE_GUIDE.md](STYLE_GUIDE.md#markdown)
- **.vscode/settings.json** — shared VS Code settings
- **.vscode/extensions.json** — Biome, markdownlint and TypeScript 7
  recommendations
- **gitflic-ci.yaml** — lint → test/build → publish on git tag
