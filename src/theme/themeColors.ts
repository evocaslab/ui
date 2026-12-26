import { normalizeHex } from "../forms/colorField";

/** WCAG 2.x AA contrast for normal text. */
export const AA_TEXT = 4.5;
/** WCAG 2.x AAA contrast for normal text (used in strong contrast mode). */
export const AAA_TEXT = 7;
/** WCAG 2.x AA contrast for UI boundaries (3:1 default, 4.5:1 strong). */
export const UI_CONTRAST_DEFAULT = 3;
export const UI_CONTRAST_STRONG = 4.5;

type Rgb = readonly [number, number, number];

function parse(hex: string): Rgb | null {
  const normal = normalizeHex(hex);
  if (normal === null) return null;
  const part = (at: number): number => Number.parseInt(normal.slice(at, at + 2), 16);
  return [part(1), part(3), part(5)];
}

function hexPart(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, "0");
}

function format([red, green, blue]: Rgb): string {
  return `#${hexPart(red)}${hexPart(green)}${hexPart(blue)}`.toUpperCase();
}

function channel(part: number): number {
  const unit = part / 255;
  return unit <= 0.039_28 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

/** Relative luminance (0 black, 1 white) of a `#RRGGBB` colour; 0 for a malformed one. */
export function luminance(hex: string): number {
  const rgb = parse(hex);
  if (rgb === null) return 0;
  const [red, green, blue] = rgb;
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

/** Contrast ratio between two colours, 1 to 21. */
export function contrastRatio(first: string, second: string): number {
  const one = luminance(first);
  const two = luminance(second);
  return (Math.max(one, two) + 0.05) / (Math.min(one, two) + 0.05);
}

/** The colour `amount` (0..1) of the way from `from` to `to`. */
export function mixColors(from: string, to: string, amount: number): string {
  const [r1, g1, b1] = parse(from) ?? [0, 0, 0];
  const [r2, g2, b2] = parse(to) ?? [0, 0, 0];
  const blend = (a: number, b: number): number => a + (b - a) * amount;
  return format([blend(r1, r2), blend(g1, g2), blend(b1, b2)]);
}

/** White or black text, whichever reads better on `background`. */
export function readableOn(background: string): string {
  return contrastRatio("#FFFFFF", background) >= contrastRatio("#000000", background) ? "#FFFFFF" : "#000000";
}

function passesAll(color: string, against: readonly string[], min: number): boolean {
  return against.every((other) => contrastRatio(color, other) >= min);
}

/** The lowest ratio of `color` against every colour in `against`. */
export function lowestContrast(color: string, against: readonly string[]): number {
  return Math.min(...against.map((other) => contrastRatio(color, other)));
}

/**
 * The passing colour closest to `color`: it is moved toward white or black in 1 % steps (whichever direction needs
 * the smaller move) until it reaches `min` against every colour in `against`. `null` when neither end can.
 */
export function nearestPassing(color: string, against: readonly string[], min: number = AA_TEXT): string | null {
  const start = normalizeHex(color);
  if (start === null) return null;
  for (let step = 0; step <= 100; step += 1) {
    const candidates = ["#FFFFFF", "#000000"].map((end) => mixColors(start, end, step / 100));
    const found = candidates.find((candidate) => passesAll(candidate, against, min));
    if (found !== undefined) return found;
  }
  return null;
}

export interface ContrastCheck {
  ok: boolean;
  /** The lowest ratio against the colours it must read on. */
  ratio: number;
  /** A passing colour near the one checked (the colour itself when it passes). */
  nearest: string | null;
}

/** AA check of `color` as text against every colour in `against`. */
export function checkContrast(color: string, against: readonly string[], min: number = AA_TEXT): ContrastCheck {
  const ratio = lowestContrast(color, against);
  return ratio >= min ? { ok: true, ratio, nearest: normalizeHex(color) } : { ok: false, ratio, nearest: nearestPassing(color, against, min) };
}
