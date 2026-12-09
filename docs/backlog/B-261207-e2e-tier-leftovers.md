---
id: B-261207-e2e-tier-leftovers
status: todo
requested: 2026-12-07
request: R-2612070813-80b0
area: quality
size: s
priority: 0
---

# Browser test tiers: close the leftovers

The full browser suite no longer blocks a landing; it runs on main and nightly and blocks `just release`
(AGENTS.md "Dev flow"). Left open:

- `pages.yml` deploys the docs site on a push to main without waiting for the `e2e` legs.
- `release.yml` builds a hand-pushed tag without reading the e2e record.
- A red or missing nightly run files no item; check that the first scheduled run happens.
- The concurrency group cancels a main run when a later push arrives, so a commit can end with no full run.
- No heavy-check lock for `just q-e2e-full` when several sessions run on one machine.
- Review `PATH_MAP` after two weeks against the failures that only main's `e2e` legs found.
