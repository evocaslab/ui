import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The README shows the logo on GitHub's page colours: white (light) and #0d1117 (dark). The logo files have a
// transparent background, so the text and the tile must read on that page colour (WCAG 3:1 for large text and
// graphics, 4.5:1 for the small tagline).
const LIGHT_PAGE = "#ffffff";
const DARK_PAGE = "#0d1117";

function read(name: string): string {
  return readFileSync(resolve(process.cwd(), "brand", name), "utf8");
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [r = 0, g = 0, b = 0] = channels;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

function fills(svg: string, tag: string): string[] {
  return [...svg.matchAll(new RegExp(`<${tag}[^>]*fill="(#[0-9a-f]{6})"`, "g"))].map((m) => m[1] ?? "");
}

describe("brand logo legibility", () => {
  it.each([
    ["logo-full-en.svg", LIGHT_PAGE],
    ["logo-full-en-dark.svg", DARK_PAGE],
  ])("%s reads on its page colour", (file, page) => {
    const svg = read(file);
    const [bigText = "", tagline = ""] = fills(svg, "text");
    const tile = fills(svg, "rect")[0] ?? "";
    expect(contrast(bigText, page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tagline, page)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tile, page)).toBeGreaterThanOrEqual(3);
  });

  it("the animated logo carries both colour schemes and stays under 5 KB", () => {
    const svg = read("logo-animated.svg");
    expect(svg).toContain("prefers-color-scheme:dark");
    expect(svg).toContain("prefers-reduced-motion:reduce");
    expect(Buffer.byteLength(svg)).toBeLessThan(5 * 1024);
    const light = { text: /\.t\{fill:(#[0-9a-f]{6})\}/, tile: /\.tile\{fill:(#[0-9a-f]{6})\}/ };
    const dark = /prefers-color-scheme:dark\)\{\.tile\{fill:(#[0-9a-f]{6})\}.*?\.t\{fill:(#[0-9a-f]{6})\}/;
    const lightText = light.text.exec(svg)?.[1] ?? "";
    const lightTile = light.tile.exec(svg)?.[1] ?? "";
    const [, darkTile = "", darkText = ""] = dark.exec(svg) ?? [];
    expect(contrast(lightText, LIGHT_PAGE)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(lightTile, LIGHT_PAGE)).toBeGreaterThanOrEqual(3);
    expect(contrast(darkText, DARK_PAGE)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(darkTile, DARK_PAGE)).toBeGreaterThanOrEqual(3);
  });

  it("the README shows one absolute PNG, which registry pages can display", () => {
    const readme = readFileSync(resolve(process.cwd(), "README.md"), "utf8");
    const url = "https://raw.githubusercontent.com/evocaslab/ui/main/brand/logo-readme.png";
    expect(readme).toContain(`<img src="${url}"`);
    expect(readme).not.toContain("<source");
    const png = readFileSync(resolve(process.cwd(), "brand", "logo-readme.png"));
    expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");
  });

  it("the README logo source carries its own white background, so it reads on a dark page too", () => {
    const svg = read("logo-readme.svg");
    const [background = "", tile = ""] = fills(svg, "rect");
    const [bigText = "", tagline = ""] = fills(svg, "text");
    expect(background).toBe(LIGHT_PAGE);
    expect(contrast(background, DARK_PAGE)).toBeGreaterThanOrEqual(3);
    expect(contrast(bigText, background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tagline, background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(tile, background)).toBeGreaterThanOrEqual(3);
  });
});
