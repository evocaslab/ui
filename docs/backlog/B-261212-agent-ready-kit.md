---
id: B-261212-agent-ready-kit
status: todo
requested: 2026-12-12
area: tooling
---

# Add a machine-readable component manifest and `llms.txt` to `@evocaslab/ui`

Source: an intake on 2026-12-12 of a short video on free design plugins for Claude. One of them, Meta's open-source
React design system Astryx (MIT, public beta since 2026-06-28; the project's own README says it ships JSDoc
composition hints, a CLI and an MCP server for agents; read through search 2026-12-12), shows what "agent ready"
means for a design system. Astryx itself is React and StyleX, so we cannot use it; the idea applies.

## Gap (measured 2026-12-12)

Already here: the public skill `skills/ui/SKILL.md`, `DESIGN.md`, the generated catalog `docs/components.md` (props,
events, slots, keyboard and a11y notes) and a rationale record per component. Missing: the catalog is Markdown only,
so an agent parses prose; there is no `components.json` and no `llms.txt`, and no "use this instead of" or
"never combine with" hint per component.

## Plan

1. Generate `components.json` beside `docs/components.md` in `just demo-docs` (name, props with types and defaults,
   slots, emits, purpose, composition hints from the doc comment), covered by the same stale-file test.
2. Ship it in `package.json` `files`, add `llms.txt` to the docs site, and point `skills/ui/SKILL.md` at the manifest.
3. Trial: one screen built by an agent with and without the manifest; compare custom markup where a component exists.

## Done when

The manifest is generated and test-checked for staleness; the trial screen has no custom markup where a component
exists and passes the repo's accessibility checks.

## Not in scope

An MCP server (only if the manifest and skill fall short in the trial); adopting Astryx or any React kit.
