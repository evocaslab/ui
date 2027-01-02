# Brand kit files

The words (audience, mission, voice, colours) are in [BRAND.md](BRAND.md); the source of truth for colours, fonts and
assets is `brand.yaml`. This page lists the files.

| File | Use |
| --- | --- |
| `logo-full-en.svg` | Full logo (mark, "ui", tagline) for light pages. Transparent background. |
| `logo-full-en-dark.svg` | The same for dark pages (lighter tile, light text). |
| `logo-full.svg` | Ukrainian tagline version. |
| `logo-animated.svg` | Tiles pop in one by one; follows `prefers-color-scheme` inside the file; no animation under `prefers-reduced-motion`. Budget: under 5 KB (`tests/brandLogo.test.ts`). |
| `logo-readme.svg`, `logo-readme.png` | The README logo: the light full logo on a white rounded card. The PNG is rendered from the SVG (736 px wide, Inter from `fonts/`). |
| `logo-mark.svg`, `logo-mark-mono.svg` | The mark alone, in colour and in one colour. |
| `favicon.svg` | Browser icon. |
| `fonts/` | Inter (OFL-1.1), Latin and Cyrillic, self-hosted. |
| `generated/` | Output of `brandforge build` (tokens, dark mark, manifest, `DESIGN.md`, the Vale style in `vale/`); never edit by hand: change `brand.yaml`, then `just q-brand-build`. |

## In the README

The masthead shows one image, `logo-readme.png`, by its absolute `raw.githubusercontent.com` URL on `main`: a package
registry page resolves no relative SVG and has no dark-mode `<picture>`, and the card's own white background reads on
both page colours. It is generated from the `masthead:` section of `dossier.yaml` (`dossier masthead --write`); the
`check` workflow fails when it drifts. `tests/brandLogo.test.ts` checks that the text and tile of each logo reach WCAG
contrast on GitHub's light (`#ffffff`) and dark (`#0d1117`) page colours.

After a logo change, render `logo-readme.svg` again with HQ's `just images-render <svg> --width 736` (with Inter
installed) and keep the name `logo-readme.png`: published pages point at it.

Not in the kit yet: a social card (the 1280x640 image GitHub shows when the link is shared).
