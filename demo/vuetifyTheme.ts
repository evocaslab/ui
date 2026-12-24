// The site's Vuetify theme in this library's own brand kit. `brandforge.css` colours the library's blocks; Vuetify's
// shell (bar, drawer, buttons, fields) reads the Vuetify theme, so it gets the same roles from the kit's tokens.
import tokens from "../brand/generated/tokens.json";

function colours(scheme: "light" | "dark"): Record<string, string> {
  const kit = tokens.color[scheme];
  return {
    background: kit.paper.$value.hex,
    surface: kit.surface.$value.hex,
    "surface-light": kit["surface-sunken"].$value.hex,
    "on-background": kit.ink.$value.hex,
    "on-surface": kit.ink.$value.hex,
    primary: kit.primary.$value.hex,
    "on-primary": kit["on-primary"].$value.hex,
  };
}

export const siteThemes = {
  light: { colors: colours("light") },
  dark: { colors: colours("dark") },
};
