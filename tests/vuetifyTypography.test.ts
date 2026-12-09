// The peer range allows Vuetify 3 and 4, and their typography classes do not overlap: Vuetify 4 dropped `text-h1..6`,
// `text-subtitle-*`, `text-body-1/2`, `text-caption`, `text-button` and `text-overline`, and Vuetify 3 has no
// `text-display-*`, `text-headline-*`, `text-title-*`, `text-body-large/medium/small` or `text-label-*`. A component
// using either set is unstyled on the other major, so components set their own type size in their CSS.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const TYPOGRAPHY =
  /\btext-(?:h[1-6]|subtitle-[12]|body-(?:[12]|large|medium|small)|caption|button|overline|display-\w+|headline-\w+|title-\w+|label-\w+)\b/g;

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return vueFiles(path);
    return entry.name.endsWith(".vue") ? [path] : [];
  });
}

describe("components and Vuetify typography classes", () => {
  it("no component uses a typography class of one Vuetify major", () => {
    const root = resolve(process.cwd(), "src");
    const hits = vueFiles(root).flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(TYPOGRAPHY)].map((match) => `${file.slice(root.length + 1)}: ${match[0]}`),
    );
    expect(hits).toEqual([]);
  });

  it("the check catches a class of either major", () => {
    expect("a text-caption b text-headline-small".match(TYPOGRAPHY)).toEqual(["text-caption", "text-headline-small"]);
  });
});
