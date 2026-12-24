// `vuetify.css` maps the Vuetify theme onto the `--ui-*` variables the components read, so an app drops its own mapping.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const css = read("src/vuetify.css").replaceAll(/\/\*[\s\S]*?\*\//g, "");
const declarations = [...css.matchAll(/(--ui-[\w-]+):\s*([^;]+);/g)].map((match) => [match[1] ?? "", match[2] ?? ""] as const);
const sources = readdirSync(resolve(process.cwd(), "src"), { recursive: true, encoding: "utf8" })
  .filter((file) => /\.(css|vue|ts)$/.test(file) && !["vuetify.css", "brandforge.css"].includes(file))
  .map((file) => read(`src/${file}`))
  .join("\n");

describe("vuetify.css", () => {
  it("covers what apps mapped by hand", () => {
    const names = declarations.map(([name]) => name);
    for (const name of ["field-bg", "field-fg", "field-error", "field-focus", "card-bg", "shell-bg", "shell-rail-bg", "shell-border-color", "stat-accent", "list-danger", "primary"]) {
      expect(names, name).toContain(`--ui-${name}`);
    }
  });

  it("takes every value from the Vuetify theme", () => {
    for (const [name, value] of declarations) expect(value, name).toContain("var(--v-");
  });

  it("sets only variables the library reads", () => {
    expect(declarations.map(([name]) => name).filter((name) => !sources.includes(`var(${name}`))).toEqual([]);
  });

  it("applies where the theme variables are, subtrees included", () => {
    expect(css).toMatch(/:root,\s*\[class\*="v-theme--"\] \{/);
  });

  it("changes nothing for an app that does not import it", () => {
    expect(sources).not.toMatch(/import\s[^;\n]*["'][./]*\/vuetify\.css["']/);
  });
});
