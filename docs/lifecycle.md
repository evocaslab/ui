# Life of a shared part

How a component or composable is proposed, tried, released, deprecated and removed, and how a decision about it is
opened again. The state is `status:` in the part's record `src/<Component>.why.md` (schema
[why.schema.json](why.schema.json)); the catalog prints it.

## States

| State | Enters when | Promise to apps | Leaves when |
| --- | --- | --- | --- |
| Proposed | a work item names two apps that need it (what each has today), the nearest existing part and why it does not fit, and the platform or peer feature that was considered | none | accepted, or closed as "stays in the app" ([boundaries](boundaries.md)) |
| `experimental` | released with a demo page, tests with axe and keys, and a record | may change in any minor, with a **Migration** line | two apps use it (to `stable`), or its experiment ends |
| `stable` | two apps use it in released code, each for at least one release; no open serious finding | breaks only after a deprecation | to `caution` or `deprecated` |
| `caution` | a known accessibility or design fault is not fixed yet | the record says the fault and the workaround | fixed (back to `stable`) or `deprecated` |
| `deprecated` | a replacement exists, or no app used it for two releases; the record has `replacement` and `remove_in` | works for at least two more minors | removed |
| Removed | `remove_in` is reached and no app uses it | the CHANGELOG has the **Migration** line | |

## Proposing and trying

1. File the work item with the two apps. A need of one app stays in that app.
2. Build it as `experimental`.
3. The part's owner, not the apps, opens the two adoption branches. Where an app has to work around the part (a slot
   refilled with the old markup, CSS on its class), that is a finding against the part. If more than a third of the old
   lines come back as slot content, the part is wrong.
4. When both apps have shipped it, set `stable`.

## Releasing

Releases are `just release <version>` (AGENTS.md). Before it tags, the release prints two lists
(`scripts/release/part_report.py`):

- **Parts used by no app**, from [app-use.json](app-use.json): the number of apps that import each part, written by
  `just q-app-copies --format use <app folders> > docs/app-use.json` (numbers only, no app names; the `app-copies` chore).
- **Experiments past their end date**: an `experimental` part with fewer than two apps, 60 days after its `since`
  release or after the `ends: YYYY-MM-DD` of its record.

The lists change nothing. Each entry is a question for the maintainers: adopt it, extend it (`ends:`, with the reason in
the record) or deprecate it.

## Deprecating and removing

1. A maintainer agrees to the batch first; nothing is deprecated by a script.
2. Set `status: deprecated`, `replacement` and `remove_in` (at least two minors ahead), and add a CHANGELOG entry that
   says how to rewrite a use.
3. The owner moves the apps. A warning alone does not move callers.
4. Remove it when `remove_in` is reached and the count over all apps is zero, with a **Migration** line. While `0.x`,
   batch breaking changes into at most one minor a week.

## Reopening a decision

A decision is reopened by a signal, not by memory: the `reopen_when` condition of a file in
[decisions/](decisions/README.md) is met, a new accessibility finding is filed against the part, or a second app builds
its own copy (`just q-app-copies`). Add a new dated decision that supersedes the old one and change the record; never
edit the old text away.
