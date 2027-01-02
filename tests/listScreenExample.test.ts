// The whole list screen of the docs (docs/guides/list-screen.md) is ready parts only: no CSS of the example's own.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "demo/full/List.vue"), "utf8");

describe("the list screen example", () => {
  it("is a whole screen: shell, menu, list page, saved views with pins", () => {
    for (const part of ["<UiAppShell", "<UiNav", "<UiPageList", ":pins=", ":pinned="]) expect(source).toContain(part);
  });

  it("has no style block, no style attribute and no class but the link slots' own", () => {
    expect(source).not.toMatch(/<style|\bstyle=|:class=|import\s+"[^"]+\.css"/u);
    const classes = [...source.matchAll(/\bclass="([^"]*)"/gu)].flatMap((match) => (match[1] ?? "").split(/\s+/u));
    expect(classes.filter((name) => !/^ui-(nav|tabbar)__/u.test(name))).toEqual([]);
  });
});
