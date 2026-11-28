---
id: B-261127-typescript-7
status: later
requested: 2026-11-27
request: R-2611270618-4279
area: quality
size: s
priority: -5
---

# TypeScript 7 as the dev compiler

Left over from `B-261127-dev-deps-majors` (2026-11-27). jsdom 31 and @types/node 26 were taken; vuetify 4 and
vue-router 5 are `B-261127-vuetify-4-dev`. TypeScript stays on 5.9: vue-tsc 3.3.14 (the latest then) cannot load `typescript@7.0.2`.
`npx vue-tsc --noEmit` fails in `resolveTscPath` with `ERR_PACKAGE_PATH_NOT_EXPORTED`, because TypeScript 7 (the native
compiler) no longer exports the path vue-tsc imports.

Take it when a vue-tsc release says it supports TypeScript 7. Check with
`pnpm view vue-tsc version peerDependencies` and the vue-tsc changelog.

## Done when

- `typescript` is `^7` in `package.json` and the full gate (vue-tsc, eslint with typescript-eslint, vitest) is green.
