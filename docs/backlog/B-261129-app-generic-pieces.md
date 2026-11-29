---
id: B-261129-app-generic-pieces
status: todo
requested: 2026-11-29
request: R-2611291140-845b
area: product
size: m
priority: 8
---

# ui: desktop-app building blocks (backend call, file drop, persisted ref, typed translations)

The maintainer asked (2026-11-29) for the generic pieces of a Tauri + Vue desktop app to move into this library now,
rather than after a second app copies them. The source is a private Tauri + Vue app; take generic code only, with no
app names, domain terms or data.

1. **Backend call:** `call(command, args)`, which uses Tauri `invoke` inside the desktop shell and an HTTP POST in a
   browser or dev server, with typed errors. `@tauri-apps/api` is an optional peer dependency.
2. **File drop:** a composable that takes dropped or picked files (Tauri drag-drop event, or a browser `DataTransfer`)
   and returns `File` objects or paths. It builds on `src/files/fileRules.ts`.
3. **Persisted ref:** `usePersistedRef(key, default, { prefix, validate })` on top of `browserStorage()`, falling back
   to memory when storage is blocked, and dropping values that fail `validate`.
4. **Typed translations:** `t()` typed by the keys of the default locale, plus a test helper that fails when another
   locale lacks a key or has an extra one (parity). It goes next to `src/locale/`.

## Done when

- The four pieces are exported from `src/index.ts`, with unit tests (vitest) for both the Tauri and the browser path,
  blocked storage, a bad stored value, and the locale parity helper.
- A short README section shows each piece in use.
- A tagged release contains them, and the source app's follow-up (switch to the tag, delete its copies) is filed in
  that repo.
- The gate passes.
