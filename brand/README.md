# Brand kit files

The words (audience, mission, voice, colours) are in [BRAND.md](BRAND.md); the source of truth for colours, fonts and
assets is `brand.yaml`. This page lists the files.

| File | Use |
| --- | --- |
| `logo-full-en.svg` | Full logo (mark, "ui", tagline) for light pages. Transparent background. |
| `logo-full-en-dark.svg` | The same for dark pages (lighter tile, light text). |
| `logo-full.svg` | Ukrainian tagline version. |
| `logo-animated.svg` | Tiles pop in one by one; follows `prefers-color-scheme` inside the file; no animation under `prefers-reduced-motion`. Budget: under 5 KB (`tests/brandLogo.test.ts`). |
| `logo-mark.svg`, `logo-mark-mono.svg` | The mark alone, in colour and in one colour. |
| `favicon.svg` | Browser icon. |
| `fonts/` | Inter (OFL-1.1), Latin and Cyrillic, self-hosted. |
| `generated/` | Output of `brandforge build` (tokens, dark mark, manifest); never edit by hand. |

## In the README

The masthead picks the logo with `<picture>`: the animated one when the visitor has not asked for reduced motion, the
dark one under `prefers-color-scheme: dark`, the light one otherwise. It is generated from the `masthead:` section of
`dossier.yaml` (`dossier masthead --write`); the `check` workflow fails when it drifts. `tests/brandLogo.test.ts`
checks that the text and tile of each logo reach WCAG contrast on GitHub's light (`#ffffff`) and dark (`#0d1117`) page
colours.

GitHub follows the visitor's operating-system scheme for `prefers-color-scheme`; a visitor whose GitHub theme differs
from the system theme can still see the other variant.

Not in the kit yet: a social card (the 1280x640 image GitHub shows when the link is shared).
