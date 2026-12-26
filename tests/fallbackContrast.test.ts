// An app that loads neither tokens.css nor vuetify.css gets the fixed fallback colours of the CSS. A dark red chosen for
// white paper is 2.6:1 on a dark page, so each red or amber fallback names a second colour for dark. jsdom computes no
// colours: this reads the files and does the arithmetic.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const DARK_SURFACE = "#1e1e1e";

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(one: string, two: string): number {
  const [a, b] = [luminance(one), luminance(two)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return name.endsWith(".css") ? [path] : [];
  });
}
const rules = cssFiles(resolve(process.cwd(), "src"))
  .map((file) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//gu, ""))
  .join("\n");

describe("danger and warning fallbacks on a dark page", () => {
  it("never fall back to the light theme's colour alone (the snack paints its own ground)", () => {
    expect(rules.match(/var\(--[\w-]+, #(?:b3261e|b26a00)\)/gu)).toEqual(["var(--ui-snack-bg, #b3261e)"]);
  });

  it("have a dark twin that is readable as text", () => {
    const twins = [...rules.matchAll(/light-dark\(#(?:b3261e|b26a00), (#[0-9a-f]{6})\)/gu)].map((match) => match[1] ?? "");
    expect(twins.length).toBeGreaterThan(10);
    for (const twin of new Set(twins)) expect(contrast(twin, DARK_SURFACE)).toBeGreaterThanOrEqual(4.5);
  });
});
