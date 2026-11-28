// Muted text in the library is the text colour at a reduced opacity (there is no separate muted colour token). jsdom
// cannot compute colour contrast, so this checks the arithmetic: the lowest opacity used for anything that is not
// disabled must keep 4.5:1 (WCAG AA) over the light and the dark surface, and no rule may go below it.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const MIN_OPACITY = 0.6;
const SURFACES = { light: { fg: 0, bg: 255 }, dark: { fg: 255, bg: 18 } } as const;

function luminance(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Contrast of a grey text colour `fg` shown at `opacity` over a grey surface `bg`. */
function mutedContrast(fg: number, bg: number, opacity: number): number {
  const blended = fg * opacity + bg * (1 - opacity);
  const [a, b] = [luminance(blended), luminance(bg)];
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.(css|vue)$/.test(name) ? [path] : [];
  });
}

describe("muted text contrast", () => {
  it.each(Object.entries(SURFACES))("keeps AA at the lowest opacity on the %s surface", (_name, { fg, bg }) => {
    expect(mutedContrast(fg, bg, MIN_OPACITY)).toBeGreaterThanOrEqual(4.5);
  });

  it("uses no opacity below the AA floor outside disabled states", () => {
    const low: string[] = [];
    for (const file of files(resolve(process.cwd(), "src"))) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        const value = /(?<![-\w])opacity:\s*(0?\.\d+)/.exec(line)?.[1];
        if (value !== undefined && Number(value) < MIN_OPACITY && !/disabled/.test(line)) low.push(`${file}: ${line.trim()}`);
      }
    }
    expect(low).toEqual([]);
  });
});
