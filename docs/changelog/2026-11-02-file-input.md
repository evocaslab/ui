# UiFileInput (feat/file-input)

`UiFileInput` adds files by picker, drag and drop and clipboard paste with one set of checks, from the practice
the org's `file-upload-ui` practice (HQ request R-2611021338-7c2b).

- `checkFiles` / `matchesAccept` / `formatBytes` / `filesOf` / `dragHasFiles` are plain functions for apps that
  build their own zone.
- Texts `file*` in the shell config; demo page and `docs/examples.md` updated.
- Tests: picker, drop, paste (and not text), paste-anywhere clean-up, disabled, list with progress/cancel/retry,
  translated words, axe, 44 px.
