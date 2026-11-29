---
id: B-261129-release-accepts-ship-gate-pass
status: todo
requested: 2026-11-29
area: tooling
size: s
priority: -3
---

# `just release` refuses a tree the ship gate already passed

Seen cutting 0.59.0 on 2026-11-29: `repos-ship` gated the release commit remotely (prime-legion, 258 s, tree
`b4e168d6…`) and landed it, but `just release 0.59.0 push` on main then stopped with "no pass recorded for this tree;
run: just q-check". `scripts/release/release.sh` reads only the local record of `scripts/quality/gate.sh passed`.
`hq q-gate-bg` did not help either: it found HQ's cached PASS for the same tree (`CACHED=` line), exited 0 and wrote
no local record. A second full `just q-check` on main (about 4 minutes) was needed only to write it.

**Done when.** `release.sh` accepts a valid PASS for the exact tree from either record (the local one, or HQ's
`gate-bg.sh cached` when `hq` is on PATH), with a test for both and for a tree with no pass; or the reason it must not
is written here. The template the script comes from (HQ) gets the same change, or an `area: review` item there.
