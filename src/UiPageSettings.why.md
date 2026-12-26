---
component: UiPageSettings
status: stable
since: "0.56.0"
why: >-
  Settings are many small groups: a page needs a list of its sections, labelled sections and one saving rule, so users do
  not have to guess whether a change was kept.
requirements:
  - id: R1
    text: Renders a section labelled by its h2 per entry, with its slot and description, and a labelled list of sections.
    test: tests/pages.test.ts
  - id: R2
    text: Choosing a section in the list moves focus to that section.
    test: tests/pages.test.ts
  - id: R3
    text: Loading hides the sections and the section list.
    test: tests/pages.test.ts
  - id: R4
    text: Only while dirty an "Unsaved changes" bar offers Save and Discard, which emit save and discard.
    test: tests/settingsCard.test.ts
  - id: R5
    text: Section cards sit in two columns above 1000 px and long section labels wrap.
    test: tests/settingsCard.test.ts
a11y:
  pattern: In-page navigation to labelled sections
  keyboard: Tab to a section link, Enter moves focus to the section
consumers:
  - UiSettingsCard
static_twin: none
alternatives_rejected:
  - { option: mixing saving rules on one page, reason: "use autosave cards, or an explicit Save for a secret, or one page-level bar for a long form" }
sources: []
---

Use it for account or app settings, with each section built from `UiSettingsCard`. Set `dirty` only for a form that
saves as a whole. Do not use it to edit a single record.
