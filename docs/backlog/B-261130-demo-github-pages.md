---
id: B-261130-demo-github-pages
status: todo
requested: 2026-11-30
request: R-2611300041-e0c8
area: docs
priority: 10
size: s
---

# Public demo on GitHub Pages

The maintainer chose GitHub Pages from a workflow on `main` (evocaslab/hq#252, option 2). Step 2 of
`B-261107-hosted-demo`.

- `.github/workflows/demo-pages.yml`: it runs on a push to `main` and by hand. It builds the demo (`dist-demo/`, base
  path `/ui/`) and deploys with `actions/upload-pages-artifact` and `actions/deploy-pages`. The actions are pinned by
  SHA, and the permissions are `contents: read`, `pages: write` and `id-token: write` only.
- Deep links (`#/<slug>`) keep working under `/ui/`.
- The README links the public demo.
- Turning Pages on (Settings > Pages > Source: GitHub Actions) is a `manual-action` issue (`just docs-actions-add`).

## Done when

- The workflow passes on `main`, and `https://evocaslab.github.io/ui/#/<slug>` opens a component page.
- The README has the link, and the manual action is closed.
