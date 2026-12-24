// Vuetify's theme colours from a Brandforge kit, for the parts Vuetify draws (dialogs, buttons, fields, bars):
// `brandforge.css` colours the library's own blocks, Vuetify reads its theme.

interface KitColour {
  readonly $value: { readonly hex: string };
}
type KitColours = Readonly<Record<string, KitColour | undefined>>;

/** The part of a kit's `brand/generated/tokens.json` this reads. */
export interface BrandTokens {
  readonly color: { readonly light: KitColours; readonly dark?: KitColours };
}

export interface BrandVuetifyTheme {
  dark: boolean;
  colors: Record<string, string>;
}

/** A Vuetify colour, then the kit's roles that fill it: the first one the kit has. */
const ROLES: readonly (readonly [string, ...string[]])[] = [
  ["background", "paper"],
  ["surface", "surface", "paper"],
  ["surface-light", "surface-sunken"],
  ["on-background", "ink"],
  ["on-surface", "ink"],
  ["primary", "primary"],
  // The same fallback as `brandforge.css`.
  ["on-primary", "on-primary", "paper"],
  ["error", "danger", "error"],
  ["success", "success"],
  ["warning", "warning"],
  ["info", "info"],
];

function theme(kit: KitColours, dark: boolean): BrandVuetifyTheme {
  const colors: Record<string, string> = {};
  for (const [name, ...roles] of ROLES) {
    const found = roles.map((role) => kit[role]?.$value.hex).find((hex) => hex !== undefined);
    if (found !== undefined) colors[name] = found;
  }
  return { dark, colors };
}

/**
 * The `themes` of `createVuetify` for a kit: `createVuetify({ theme: { themes: brandVuetifyThemes(tokens) } })`, with
 * `tokens` from `brand/generated/tokens.json`. A colour the kit lacks keeps Vuetify's own; a kit without a dark theme
 * leaves Vuetify's dark one. The kit's CSS follows `data-theme`, so an app that switches Vuetify's theme sets it too.
 */
export function brandVuetifyThemes(tokens: BrandTokens): Record<string, BrandVuetifyTheme> {
  const themes: Record<string, BrandVuetifyTheme> = { light: theme(tokens.color.light, false) };
  if (tokens.color.dark !== undefined) themes["dark"] = theme(tokens.color.dark, true);
  return themes;
}
