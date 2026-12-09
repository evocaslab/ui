export interface ColorSwatch {
  /** `#RRGGBB`. */
  color: string;
  /** Names the swatch for assistive technology; a colour alone says nothing. */
  name: string;
}

const HEX = /^#?([0-9a-f]{6})$/i;

/** `#RRGGBB` uppercase from `3d5a80` or `#3d5a80`; `null` when it is not six hex digits. */
export function normalizeHex(value: string): string | null {
  const digits = HEX.exec(value.trim())?.[1];
  return digits === undefined ? null : `#${digits.toUpperCase()}`;
}
