# User stories

Reviewed against the code on 2026-11-26.

Who uses `@evocaslab/ui` and what they need from it. The system itself is drawn in
[ARCHITECTURE.md](../ARCHITECTURE.md); what the library owns versus the apps is in [boundaries.md](boundaries.md).

Who:

- **App developer**: builds a Vue + Vuetify app and installs the package from a git tag.
- **App end user**: uses such an app with a keyboard, a screen reader or a phone.
- **Maintainer**: keeps the library, tags releases and changes shared components.

One entry per goal, the Given/When/Then lines that confirm it ("done when"), and the test or command that proves it.
Status: `built` (every line names a test that exists), `partial` (some lines are checked by a recipe or review, not a
test), `planned`, `gap`. `dossier check` validates the form.

## Index

| Id | Goal | Actor | Status |
| --- | --- | --- | --- |
| US-1 | import ready components and composables from one package root | App developer | built |
| US-2 | find a component's props, events, slots and keyboard notes in one catalog | App developer | built |
| US-3 | copy-paste snippets that are the same code as the live demo | App developer | built |
| US-4 | override every default English text and the look through variables | App developer | built |
| US-5 | pin a release tag and read a Migration line on a breaking change | App developer | partial |
| US-6 | a build stamp (version, commit, `-dirty`) for a Vite build | App developer | built |
| US-7 | every dialog, menu and form works with the keyboard and keeps focus | App end user | built |
| US-8 | no accessibility violations on any component | App end user | built |
| US-9 | the app is usable at phone width, with touch targets of at least 44 px | App end user | built |
| US-10 | theme, language, list views and menu state are remembered | App end user | built |
| US-11 | `vue`, `vuetify` and `vue-router` stay peer dependencies | Maintainer | partial |
| US-12 | a release only from a green `main`, by one recipe | Maintainer | partial |

## US-1: import ready components and composables from one package root

```yaml
schema: 1
id: US-1
actor: App developer
goal: import ready components and composables from one package root
why: so that I do not rebuild dialogs, forms, lists and the app shell in every app
status: built
accept:
  - gwt: Given a runtime export of src/index.ts, when the demo registry is read, then it has a demo page and an example.
    test: has a page for every runtime export, and none for a name that does not exist
```

## US-2: find a component's props, events, slots and keyboard notes in one catalog

```yaml
schema: 1
id: US-2
actor: App developer
goal: find a component's props, events, slots and keyboard notes in one catalog
why: so that I use a component without reading its source
status: built
accept:
  - gwt: Given a changed component, when the tests run, then they fail while docs/components.md is stale.
    test: "keeps docs/components.md equal to the components (run `just demo-docs` to update)"
proof:
  cmd: just demo-docs
```

## US-3: copy-paste snippets that are the same code as the live demo

```yaml
schema: 1
id: US-3
actor: App developer
goal: copy-paste snippets that are the same code as the live demo
why: so that the documentation cannot drift from the behavior
status: built
accept:
  - gwt: Given the example files, when the tests run, then docs/examples.md must equal them.
    test: "keeps docs/examples.md equal to the example files (run `just demo-docs` to update)"
```

## US-4: override every default English text and the look through variables

```yaml
schema: 1
id: US-4
actor: App developer
goal: override every default English text and the look through variables
why: so that the app keeps its own language and brand
status: built
accept:
  - gwt: Given texts in the shell config (shellText, pageText, listText and the like), when the shell renders, then it shows those texts.
    test: takes its texts from the shell config
  - gwt: Given a --ui-* variable set by the app, when the shell renders, then the bar takes its colour from it.
    test: colours the bar with --ui-shell-bg and leaves the page transparent
```

## US-5: pin a release tag and read a Migration line on a breaking change

```yaml
schema: 1
id: US-5
actor: App developer
goal: pin a release tag and read a Migration line on a breaking change
why: so that upgrading is a planned step, not a surprise
status: partial
accept:
  - gwt: Given a released version, when its CHANGELOG section is compared with the tag, then a changed released section fails.
    test: test_changed_released_section_fails
  - gwt: Given a breaking release, when CHANGELOG.md is read, then it has a Migration line (review only, no test).
```

## US-6: a build stamp (version, commit, `-dirty`) for a Vite build

```yaml
schema: 1
id: US-6
actor: App developer
goal: a build stamp (version, commit, -dirty) for my Vite build
why: so that the running app can show and compare its version
status: built
accept:
  - gwt: Given a Vite build in a git checkout, when the plugin runs, then the stamp reads the commit and the dirty flag from git.
    test: reads git for the commit and the dirty flag
  - gwt: Given the buildInfo plugin from @evocaslab/ui/vite, when the app builds, then it emits build.json and define entries.
    test: the plugin emits it as build.json and exposes define entries
```

## US-7: every dialog, menu and form works with the keyboard and keeps focus

```yaml
schema: 1
id: US-7
actor: App end user
goal: every dialog, menu and form works with the keyboard and keeps focus
why: so that I can use the app without a mouse
status: built
accept:
  - gwt: Given an open dialog, when Escape is pressed, then it closes.
    test: closes on Escape
  - gwt: Given a dialog opened from a control, when it closes, then focus returns to that control.
    test: returns focus to the element that opened it
  - gwt: Given any exported component, when the contract guard runs, then the component has a test and a registry page with keyboard and a11y notes.
    test: has a registry page with keyboard and a11y notes for each component
```

## US-8: no accessibility violations on any component

```yaml
schema: 1
id: US-8
actor: App end user
goal: no accessibility violations on any component
why: so that a screen reader can use the app
status: built
accept:
  - gwt: Given every demo example, when the axe sweep mounts it, then it has no serious or critical violation.
    # The sweep's per-example cases have templated names (`it.each`), so this names the case that keeps them complete.
    test: finds every example file
  - gwt: Given a deliberately inaccessible fragment, when axe runs, then it reports the violations (the check is live).
    test: reports an unnamed button and an unlabelled input in a deliberately inaccessible fragment
```

## US-9: the app is usable at phone width, with touch targets of at least 44 px

```yaml
schema: 1
id: US-9
actor: App end user
goal: the app is usable at phone width, with touch targets of at least 44 px
why: so that I can use it on my phone
status: built
accept:
  - gwt: Given the demo at phone width, when a page is wider than the viewport, then the Playwright spec e2e/phone-width.spec.ts fails.
    test: catches a deliberately wide block
  - gwt: Given a collapsible, when its CSS is read, then the trigger is at least 44 px high.
    test: makes the trigger at least 44 px high
```

## US-10: theme, language, list views and menu state are remembered

```yaml
schema: 1
id: US-10
actor: App end user
goal: my theme, language, list views and menu state are remembered
why: so that I do not set them again on every visit
status: built
accept:
  - gwt: Given a value saved under a versioned ui.* key, when it is read back, then it round-trips with the prefix.
    test: round-trips with the prefix
  - gwt: Given storage that throws, when the page reads or writes a key, then it still works.
    test: survives storage that throws
```

## US-11: `vue`, `vuetify` and `vue-router` stay peer dependencies

```yaml
schema: 1
id: US-11
actor: Maintainer
goal: vue, vuetify and vue-router stay peer dependencies
why: so that the app and the library never load two copies
status: partial
accept:
  - gwt: Given package.json, when it is read, then vue, vuetify and vue-router are under peerDependencies and files ships no tests or demo (review only, no test).
```

## US-12: a release only from a green `main`, by one recipe

```yaml
schema: 1
id: US-12
actor: Maintainer
goal: a release only from a green main, by one recipe
why: so that a tag always matches the version and the changelog
status: partial
accept:
  - gwt: Given a version, when just release runs, then it checks that the tag matches package.json and the CHANGELOG section (recipe, no test).
proof:
  cmd: just release <version>
```

## Retired

None.
