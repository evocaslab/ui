// src/static/manifest.json lists the sha256 and size of each framework-free file, so a consumer that vendors a pinned
// copy can check it (docs/static-layer.md). Regenerate with `just release-static-manifest`.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const dir = resolve(process.cwd(), "src/static");

interface Manifest {
  files: Record<string, { sha256: string; bytes: number }>;
}

const manifest = JSON.parse(readFileSync(resolve(dir, "manifest.json"), "utf8")) as Manifest;

describe("static manifest", () => {
  it("names the twenty-one static files", () => {
    expect(Object.keys(manifest.files).sort()).toEqual([
      "appearance-presets.js",
      "appearance.css",
      "appearance.js",
      "chart.css",
      "chart.js",
      "code.css",
      "diagram.css",
      "diagram.js",
      "language-picker.css",
      "language-picker.js",
      "layout.css",
      "pages.css",
      "parts.css",
      "parts.js",
      "prefs.css",
      "prefs.js",
      "site.css",
      "theme-init.js",
      "tokens.css",
      "ui.css",
      "ui.js",
    ]);
  });

  it.each(Object.entries(manifest.files))("%s matches its recorded sha256 and size", (name, entry) => {
    const bytes = readFileSync(resolve(dir, name));
    expect(createHash("sha256").update(bytes).digest("hex")).toBe(entry.sha256);
    expect(bytes.length).toBe(entry.bytes);
  });
});
