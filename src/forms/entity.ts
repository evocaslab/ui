import { normalizeHex } from "./colorField";

/** One icon an app offers: `value` is what is stored, `name` is in the app's language, `path` is an SVG path (24 grid). */
export interface IconOption {
  value: string;
  name: string;
  path: string;
}

/** The fields every named entity shares; `""` means empty, `color` is `#RRGGBB`. */
export interface EntityValues {
  name: string;
  description: string;
  icon: string;
  color: string;
}

export type EntityField = keyof EntityValues;

/** Black or white, whichever reads better on `color` (at least 4.5:1 on any colour, in either theme). */
export function inkOn(color: string): "#000000" | "#FFFFFF" {
  const hex = normalizeHex(color) ?? "#FFFFFF";
  const [r, g, b] = [1, 3, 5].map((from) => {
    const channel = Number.parseInt(hex.slice(from, from + 2), 16) / 255;
    return channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#FFFFFF";
}
