// Every duration in the kit's stylesheets is a named token of src/motion.css (DESIGN.md, "Motion").
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const src = resolve(process.cwd(), "src");
const read = (path: string): string => readFileSync(resolve(src, path), "utf8");
const sheets = (readdirSync(src, { recursive: true }) as string[]).filter((path) => path.endsWith(".css")).sort();
// motion.css declares the tokens; static/tokens.css is generated and carries a copy of it.
const TOKEN_FILES = ["motion.css", "static/tokens.css"];
// 0.01ms is not a design duration: it is how reduced motion collapses every animation while keeping its events.
const durations = (css: string): string[] =>
  (css.replace(/\/\*[\s\S]*?\*\//g, "").match(/(?<![\w.-])(\d*\.)?\d+m?s(?![\w-])/g) ?? []).filter((found) => found !== "0.01ms");

describe("motion tokens", () => {
  it.each(sheets.filter((path) => !TOKEN_FILES.includes(path)))("%s writes no duration literal", (path) => {
    expect(durations(read(path))).toEqual([]);
  });

  it("finds a literal when there is one", () => {
    expect(durations("a { transition: opacity .2s, width 150ms; animation: x 1s linear; }")).toEqual([".2s", "150ms", "1s"]);
  });

  it("imports the tokens in every component sheet that reads one", () => {
    const missing = sheets.filter(
      (path) =>
        !path.startsWith("static/") &&
        path !== "motion.css" &&
        read(path).includes("var(--ui-motion-") &&
        !/@import "\.\.?\/motion\.css";/.test(read(path)),
    );
    expect(missing).toEqual([]);
  });

  it("gives static pages the same tokens", () => {
    const tokens = read("motion.css").match(/--ui-motion-[\w-]+: [^;]+;/g) ?? [];
    expect(tokens.length).toBeGreaterThan(10);
    for (const token of tokens) expect(read("static/tokens.css")).toContain(token);
  });
});
