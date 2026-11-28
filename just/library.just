# Vue package: build check and release (scripts/release/). Practice: HQ practices/shared-libraries.md.

# Build what the package ships: sources only, so this type-checks them (vue-tsc)
[group('dev')]
dev-build *args:
    pnpm exec vue-tsc --noEmit {{ args }}

# A library has no app to run
[group('dev')]
dev-run *args:
    @echo "n/a: library"

# Cut a release: tag v<version> = package.json, green gate, CHANGELOG section, annotated tag; `push` also pushes it
[group('release')]
release version *push:
    scripts/release/release.sh {{ version }} {{ push }}

# Run the visual demo (Vite + Vuetify, demo/) with hot reload; open the printed URL
[group('dev')]
demo *args:
    pnpm exec vite --config demo/vite.config.ts {{ args }}

# Build the demo into dist-demo/ (not shipped: package.json `files` lists only src and CHANGELOG.md)
[group('dev')]
demo-build:
    pnpm exec vite build --config demo/vite.config.ts

# Rewrite docs/examples.md from demo/registry.ts and demo/examples/ (tests/demo.test.ts fails when it is stale)
[group('docs')]
demo-docs:
    UPDATE_EXAMPLES=1 pnpm exec vitest run tests/demo.test.ts tests/components.test.ts
