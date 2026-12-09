// Guard: every component file in src/ is exercised by at least one test file (by name), so a new component cannot land
// without a test or a registry page (the contract table).
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { pages } from "../demo/registry";

const root = process.cwd();
const components = readdirSync(resolve(root, "src"))
  .filter((file) => file.endsWith(".vue"))
  .map((file) => file.replace(/\.vue$/, ""));
const testSources = readdirSync(resolve(root, "tests"))
  .filter((file) => file.endsWith(".test.ts") && file !== "contractGuard.test.ts")
  .map((file) => readFileSync(resolve(root, "tests", file), "utf8"));

describe("component test guard", () => {
  it("finds the components", () => {
    expect(components.length).toBeGreaterThan(50);
  });

  // The contract table is demo/registry.ts: one page per export with keyboard and a11y notes (props, slots and
  // events come from the component itself into docs/components.md).
  it("has a registry page with keyboard and a11y notes for each component", () => {
    const missing = components.filter(
      (name) => !pages.some((page) => page.exports.includes(name) && page.keyboard.length > 0 && page.a11y.length > 0),
    );
    expect(missing).toEqual([]);
  });

  it("has a test that names each component", () => {
    const untested = components.filter((name) => !testSources.some((source) => new RegExp(`\\b${name}\\b`).test(source)));
    expect(untested).toEqual([]);
  });
});
