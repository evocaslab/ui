import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { pages } from "../demo/registry";
import { guides } from "../demo/site";

// A landing runs only the mapped browser specs, so a new demo page without its screenshots would pass its pull request
// and turn main red: this asks for the files without a browser. The slugs and variants are those of e2e/visual.spec.ts.
const slugs = ["home", ...guides.map((entry) => entry.slug), ...pages.map((entry) => entry.slug)];

const missingBaselines = (names: readonly string[], files: ReadonlySet<string>): string[] =>
  names
    .flatMap((name) => ["light", "dark", "uk"].map((variant) => `${name}-${variant}-linux.png`))
    .filter((file) => !files.has(file));

describe("visual baselines", () => {
  it("exist for every page and guide, in light, dark and uk", () => {
    const files = new Set(readdirSync(resolve(process.cwd(), "e2e/visual.spec.ts-snapshots")));

    expect(missingBaselines(slugs, files)).toEqual([]);
  });

  it("names a missing one", () => {
    const files = new Set(["split-light-linux.png", "split-uk-linux.png"]);

    expect(missingBaselines(["split"], files)).toEqual(["split-dark-linux.png"]);
  });
});
