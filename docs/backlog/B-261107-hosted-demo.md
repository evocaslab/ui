---
id: B-261107-hosted-demo
status: blocked
blocked_by: evocaslab/hq#49
requested: 2026-11-07
area: docs
size: m
request: R-2611071558-dda4
---

# Browsable hosted demo, deep link per component

The maintainer wants a web demo of the library. A local demo exists (`just demo`, one page per component, 48 pages).
Do the safe version first; a public deploy is outward-facing and waits for the maintainer's answer.

The static build with a deep link per component (`#/<slug>`) is done and documented in the README. Do:

1. Serve it on the tailnet through HQ: an entry in `~/dev/hq/infra/web-apps.yaml` (`just web-tailnet` in HQ) that
   serves `dist-demo/` of the main checkout; rebuild after a landing (a `just demo-build` step in the release or land
   flow). Work in HQ by its own rules.
2. Public hosting (GitHub Pages or similar): not done here. Asked as a maintainer-question with options.

Depends on the maintainer's answer only for step 2.

## Update 2026-11-12

Nothing is left for an agent here:

- Step 1 is built in HQ: the `ui` entry in `infra/web-apps.yaml` (disabled), `ui-demo.service` and
  `ui-demo-build.timer` in `infra/services.yaml`. It needs the maintainer's tag-bound auth key, installing the units and
  `enabled: true`: manual action evocaslab/hq#49. Delete this item when that is done and the demo answers on
  its private tailnet URL (HQ `infra/web-apps.yaml`).
- Step 2 (public hosting) is asked as maintainer-question evocaslab/ui#18; act on the answer on a branch.

## Decision 2026-11-30 (evocaslab/hq#252, R-2611300041-e0c8)

The answer is option 2: GitHub Pages from a workflow on `main`. That is already live:
`.github/workflows/pages.yml` deploys the demo to <https://docs.evocaslab.com/ui/>, and the README links it. Step 2 is
done. Step 1 (the private tailnet copy, evocaslab/hq#49) is only needed if a private build is still wanted next to the
public one. Delete this item when evocaslab/hq#49 is closed or dropped.
