# Decisions

Decisions that are costly to reverse or easy to forget the reason for. One file per decision:
`NNNN-<slug>.md` (next free number), with YAML front matter (`id` equal to the file name, `status`: proposed,
accepted, rejected, deprecated or superseded with `superseded_by`, `date`, `reopen_when`), `# Title`, and the sections
`Context` (what forced a choice), `Considered options` (a table of at least two), `Decision` (what we do),
`Consequences` (what it costs and enables). `dossier check` validates the format.

A decision is never edited away: a later one supersedes it and says so.

- [0001: the language picker scales with the number of languages; flags are opt-in](0001-language-picker.md)
- [0002: list engine v2: four toolbar groups, ordered sort levels, optional entries](0002-list-engine-v2.md)
- [0003: touch gestures: swipe closes the shell drawer; no swipe on list rows yet](0003-touch-gestures.md)
