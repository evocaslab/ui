---
id: B-261206-public-ready-emails
status: todo
requested: 2026-12-06
request: R-2612061730-b043
area: review
size: s
priority: 0
---

# public-ready `emails` check fails: a real-looking e-mail domain in the worst-case data

`just repos-public-ready evocaslab/ui` (in `~/dev/hq`) reports:

`fail emails  1 commit identity domain(s) outside the safe list (branches, tags, origin: see %ae in git log); demo/data/worst.ts:60, docs/worst-case-data.md:51`

The two file hits are the `LONG_EMAIL` fixture, an address at the 64-character local-part limit with the domain
`kharkiv-regional-state-administration.gov.ua`, which looks like a real public body. The check also names a commit
identity domain outside the safe list; find it with `git log --all --format=%ae | sort -u`.

## Done when

- `LONG_EMAIL` keeps its length (64-character local part, a long domain) but uses a reserved domain (`example.com` or a
  long subdomain of it) in `demo/data/worst.ts`, `docs/worst-case-data.md` and any test that pins it; `just demo-docs` run.
- The commit-identity part is either fixed by the check's own remedy (mailmap or history rule per
  [HQ supply-chain-security](https://github.com/evocaslab/hq/blob/main/practices/supply-chain-security.md#before-a-repo-goes-public))
  or recorded as accepted with the reason.
- `just repos-public-ready evocaslab/ui` shows `ok emails`.
