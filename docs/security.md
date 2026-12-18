# Security scan record

`just q-ommascan` runs ommascan's static scan with the public profile and prints one line (result JSON in
`.quality/ommascan.json`, gitignored). A finding is fixed or recorded here one by one. Needs a built `ommascan` binary
(see the script header). Last run: 2026-11-24, 4 findings, all recorded below.

| Finding | Where | Verdict |
| --- | --- | --- |
| `agent-pipe-to-shell` (medium) | `needs.yaml` | Accepted: the line is the documented install command for `uv` (`fix:` text shown to a developer by `needs`), never run by the repo or CI. |
| `js-hardcoded-secret` (high) | `src/shell/shellText.ts` | False positive: keys such as `showPassword` are UI label texts ("Show password"), not credentials. |
| `GHSA-3g3m-2fjr-6pw4` (high), `glob` 13.0.7 | `pnpm-lock.yaml` | Dev-only and transitive (`@vue/test-utils` → `js-beautify`); not in the shipped package; resolved by the 7-day-cooldown dependency updates when a fixed version passes the cooldown. |
| `GHSA-g3hv-75wg-m249` (high), `minimatch` 10.2.6 | `pnpm-lock.yaml` | Dev-only and transitive (`typescript-eslint`); not in the shipped package; same route as above. |

Re-run after every dependency update and before a release; update this table when a finding appears or goes away.
