import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// The pixel baselines are only valid in one browser image: its version, its digest and the CI job's container are
// one pin (e2e/playwright-image.env).
const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const pin = read("e2e/playwright-image.env");
const value = (key: string): string => new RegExp(`^${key}=(.+)$`, "m").exec(pin)?.[1] ?? "";

describe("the pinned Playwright image", () => {
  const image = value("PLAYWRIGHT_IMAGE");
  const version = value("PLAYWRIGHT_VERSION");

  it("is pinned by digest and named for the Playwright version", () => {
    expect(image).toMatch(/^mcr\.microsoft\.com\/playwright:v[\d.]+-noble@sha256:[0-9a-f]{64}$/);
    expect(image).toContain(`:v${version}-`);
  });

  it("equals the @playwright/test version", () => {
    const manifest = JSON.parse(read("package.json")) as { devDependencies: Record<string, string> };
    expect(manifest.devDependencies["@playwright/test"]).toBe(version);
  });

  it("is the base of e2e/Dockerfile.playwright", () => {
    expect(read("e2e/Dockerfile.playwright")).toContain(`FROM ${image}\n`);
  });

  it("is the container of every browser job in check.yml", () => {
    const workflow = read(".github/workflows/check.yml");
    const images = [...workflow.matchAll(/^ {6}image: (\S+)$/gm)].map((match) => match[1]);
    expect(images).toHaveLength(2);
    for (const used of images) expect(used).toBe(image);
  });
});
