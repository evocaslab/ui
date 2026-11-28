# feat/demo-and-tests: demo app, examples, more tests

- `demo/` Vite + Vuetify app (`just demo`, `just demo-build`): one page per export, light/dark switch.
- `docs/examples.md` generated from `demo/examples/` (`just demo-docs`); `tests/demo.test.ts` ties exports, pages and
  doc together.
- New tests (`tests/dialogBehavior.test.ts`, `tests/gaps.test.ts`) and two fixes they found: dialog focus return,
  focus on "Keep editing". See [CHANGELOG.md](../../CHANGELOG.md).
