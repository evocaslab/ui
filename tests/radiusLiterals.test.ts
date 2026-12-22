// DESIGN.md "Elevation and shapes": radii come from the `--ui-*-radius` variables. This is a ratchet
// (B-261201-ui-nested-radius-tokens): the count of literal `border-radius` lengths in `src/` may go down, never up.
// A pill (999px), a circle (50%) and 0 are shapes, not nested corners, and are not counted. Lower LIMIT when you
// convert a literal to a `var(--ui-*-radius, fallback)`.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const LIMIT = 78;

function styleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return styleFiles(path);
    return /\.(?:css|vue)$/u.test(entry.name) ? [path] : [];
  });
}

/** The value of every `border-radius` declaration that starts with a literal px, rem or em length. */
function literalRadii(css: string): string[] {
  const stripped = css.replace(/\/\*[\s\S]*?\*\//gu, "");
  return [...stripped.matchAll(/border(?:-[a-z]+){0,2}-radius\s*:\s*([^;}]+)/gu)]
    .map((m) => (m[1] ?? "").trim())
    .filter((value) => /^[\d.]+(?:px|rem|em)\b/u.test(value) && !/^999/u.test(value));
}

describe("literal border radii", () => {
  it("do not grow past the recorded count", () => {
    const found = styleFiles(resolve(process.cwd(), "src")).flatMap((file) => literalRadii(readFileSync(file, "utf8")));
    expect(found.length, `${String(found.length)} literal radii, limit ${String(LIMIT)}: use var(--ui-*-radius) or the nested pattern`).toBeLessThanOrEqual(LIMIT);
  });
});
