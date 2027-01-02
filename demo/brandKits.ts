// The three kits of the "Use your brand" page, in the shape Brandforge writes them, and the scoping that lets one page
// show any of them inside one box: Amber Studio (this library's own kit, brand/generated, which sets no corners or
// density), Fjord Teal (round and roomy) and Plum Press (square, compact, monospace). The last two are made up.
import type { UiBrandKit } from "../src/brandKit";

import bridge from "../src/brand.css?raw";
import ownTokens from "../brand/generated/tokens.css?raw";
import ownMarkDark from "../brand/generated/mark-dark.svg?raw";
import ownMark from "../brand/generated/favicon.svg?raw";

export interface DemoKit {
  id: string;
  name: string;
  /** The kit's `brand/generated/tokens.css`. */
  tokens: string;
  kit: UiBrandKit;
}

const picture = (svg: string): string => `data:image/svg+xml,${encodeURIComponent(svg)}`;

const FJORD_DARK = `color-scheme: dark;
  --color-paper: #0D1518;
  --color-surface: #152227;
  --color-surface-sunken: #1F3239;
  --color-ink: #E6F1F4;
  --color-muted: #A3BAC2;
  --color-border-strong: #73919C;
  --color-primary: #5DD6DF;
  --color-on-primary: #05272A;
  --color-primary-text: #8FE5EB;
  --color-focus: #E6F1F4;`;

const FJORD_TOKENS = `:root {
  color-scheme: light;
  --color-paper: #F3F7F8;
  --color-surface: #FFFFFF;
  --color-surface-sunken: #DCE7EA;
  --color-ink: #102026;
  --color-muted: #455C66;
  --color-border-strong: #5E7984;
  --color-primary: #0B6E75;
  --color-on-primary: #FFFFFF;
  --color-primary-text: #08575D;
  --color-focus: #0B242B;
  --font-display: Inter, system-ui, sans-serif;
  --font-body: Inter, system-ui, sans-serif;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
  ${FJORD_DARK}
  }
}
:root[data-theme="dark"] {
  ${FJORD_DARK}
}
`;

/** The values a kit may add to Brandforge's colours and fonts: corners and density, nothing else. */
export const FJORD_VALUES = `:root {
  --kit-radius-control: 12px;
  --kit-radius-card: 16px;
  --kit-radius-chip: 999px;
  --kit-control-height: 3rem;
  --kit-row-height: 3.5rem;
}
`;

const PLUM_DARK = `color-scheme: dark;
  --color-paper: #181016;
  --color-surface: #231821;
  --color-surface-sunken: #31222E;
  --color-ink: #F5EBF2;
  --color-muted: #C4ACBE;
  --color-border-strong: #9A7F93;
  --color-primary: #E99AD3;
  --color-on-primary: #34082A;
  --color-primary-text: #F2BCE3;
  --color-focus: #F5EBF2;`;

const PLUM_TOKENS = `:root {
  color-scheme: light;
  --color-paper: #FAF6F9;
  --color-surface: #FFFFFF;
  --color-surface-sunken: #EFE3EC;
  --color-ink: #241521;
  --color-muted: #5C4557;
  --color-border-strong: #85697E;
  --color-primary: #8A2E73;
  --color-on-primary: #FFFFFF;
  --color-primary-text: #6E215B;
  --color-focus: #241521;
  --font-display: ui-monospace, "Liberation Mono", Menlo, Consolas, monospace;
  --font-body: ui-monospace, "Liberation Mono", Menlo, Consolas, monospace;
  --kit-radius-control: 0px;
  --kit-radius-card: 0px;
  --kit-radius-chip: 0px;
  --kit-control-height: 2.75rem;
  --kit-row-height: 2.5rem;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
  ${PLUM_DARK}
  }
}
:root[data-theme="dark"] {
  ${PLUM_DARK}
}
`;

const ring = (tile: string, line: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${tile}"/><circle cx="12" cy="12" r="6" fill="none" stroke="${line}" stroke-width="3"/></svg>`;

export const demoKits: readonly [DemoKit, DemoKit, DemoKit] = [
  { id: "amber", name: "Amber Studio", tokens: ownTokens, kit: { mark: picture(ownMark), markDark: picture(ownMarkDark) } },
  { id: "fjord", name: "Fjord Teal", tokens: FJORD_TOKENS + FJORD_VALUES, kit: { mark: picture(ring("#0B6E75", "#FFFFFF")), markDark: picture(ring("#5DD6DF", "#05272A")) } },
  { id: "plum", name: "Plum Press", tokens: PLUM_TOKENS, kit: { mark: picture(ring("#8A2E73", "#FFFFFF")), markDark: picture(ring("#E99AD3", "#34082A")) } },
];

/** The bridge's text, as an app would import it. */
export const bridgeCss: string = bridge;

/** The variables `brand.css` reads when a kit has them. */
const OPTIONAL_ROLES = [
  "color-surface",
  "color-surface-sunken",
  "color-muted",
  "color-secondary",
  "color-border-strong",
  "color-primary-text",
  "color-focus",
  "color-danger",
  "color-error",
  "color-on-primary",
  "color-success",
  "color-warning",
  "font-display",
  "font-body",
  "font-sans",
  "kit-radius-control",
  "kit-radius-card",
  "kit-radius-chip",
  "kit-control-height",
  "kit-row-height",
];

/** A kit's tokens and the bridge, moved from `:root` to `box`; the theme attribute stays on the root element. */
export function scopedKitCss(tokens: string, box: string): string {
  // The page itself wears a kit: without this, a role this kit lacks would be taken from the page's one.
  const reset = `${box} {\n${OPTIONAL_ROLES.map((role) => `  --${role}: initial;`).join("\n")}\n}`;
  return `${reset}\n${tokens}\n${bridge}`
    .replaceAll(/\/\*[^*]*(?:\*(?!\/)[^*]*)*\*\//g, "")
    .replaceAll(/@font-face\s*\{[^}]*\}/g, "")
    .replaceAll(":where(body)", box)
    .replaceAll(/^html \{/gm, `${box} {`)
    .replaceAll(":root:root", `${box}${box}`)
    .replaceAll(/:root(\[data-theme="(?:dark|light)"\]|:not\(\[data-theme="light"\]\))/g, (_all, theme: string) => `:root${theme} ${box}`)
    .replaceAll(/:root(?![[:])/g, box);
}
