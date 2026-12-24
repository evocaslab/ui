// The two kits of the "Use your brand" page, in the shape Brandforge writes them, and the scoping that lets one page
// show either inside one box: this library's own kit (brand/generated) and a made-up one.
import type { UiBrandKit } from "../src/brandKit";

import bridge from "../src/brandforge.css?raw";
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

const HARBOR_DARK = `color-scheme: dark;
  --color-paper: #0E1B1E;
  --color-surface: #15282C;
  --color-ink: #E4F1F0;
  --color-secondary: #9DBBBA;
  --color-primary: #5FD0C5;
  --color-on-primary: #05201D;`;

const HARBOR_TOKENS = `:root {
  color-scheme: light;
  --color-paper: #F2F7F6;
  --color-surface: #FFFFFF;
  --color-ink: #10272B;
  --color-secondary: #47686B;
  --color-primary: #0B6E69;
  --color-on-primary: #FFFFFF;
  --font-body: Georgia, "Times New Roman", serif;
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
  ${HARBOR_DARK}
  }
}
:root[data-theme="dark"] {
  ${HARBOR_DARK}
}
`;

const wave = (tile: string, line: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="60" fill="${tile}"/><path d="M18 68q21-30 42 0t42 0" fill="none" stroke="${line}" stroke-width="12" stroke-linecap="round"/></svg>`;

export const demoKits: readonly [DemoKit, DemoKit] = [
  { id: "ui", name: "ui", tokens: ownTokens, kit: { mark: picture(ownMark), markDark: picture(ownMarkDark) } },
  { id: "harbor", name: "Harbor", tokens: HARBOR_TOKENS, kit: { mark: picture(wave("#0B6E69", "#FFFFFF")), markDark: picture(wave("#5FD0C5", "#05201D")) } },
];

/** The bridge's text, as an app would import it. */
export const bridgeCss: string = bridge;

/** The variables `brandforge.css` reads when a kit has them. */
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
];

/** A kit's tokens and the bridge, moved from `:root` to `box`; the theme attribute stays on the root element. */
export function scopedKitCss(tokens: string, box: string): string {
  // The page itself wears a kit: without this, a role this kit lacks would be taken from the page's one.
  const reset = `${box} {\n${OPTIONAL_ROLES.map((role) => `  --${role}: initial;`).join("\n")}\n}`;
  return `${reset}\n${tokens}\n${bridge}`
    .replaceAll(/\/\*[^*]*(?:\*(?!\/)[^*]*)*\*\//g, "")
    .replaceAll(/@font-face\s*\{[^}]*\}/g, "")
    .replaceAll(":where(body)", box)
    .replaceAll(":root:root", `${box}${box}`)
    .replaceAll(/:root(\[data-theme="(?:dark|light)"\]|:not\(\[data-theme="light"\]\))/g, (_all, theme: string) => `:root${theme} ${box}`)
    .replaceAll(/:root(?![[:])/g, box);
}
