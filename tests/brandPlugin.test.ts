// @vitest-environment node
// `brandPlugin`: one import of `virtual:ui-brand` builds a kit's colours, fonts and pictures into the app, for two
// different kits, and each kit passes the contrast check against `brand.css`.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { build } from "vite";

import { demoKits } from "../demo/brandKits";
import { brandContrastProblems } from "../src/testing";
import { brandPlugin } from "../src/vite";

const bridge = readFileSync(resolve(process.cwd(), "src/brand.css"), "utf-8");
let root = "";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "ui-brand-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** The built app of `main.js`, its script and style as text. The library's script stays outside the bundle. */
async function built(dir: string): Promise<{ js: string; css: string }> {
  writeFileSync(join(root, "main.js"), `import brand, { kit } from "virtual:ui-brand";\nglobalThis.app = [brand, kit];\n`);
  const result = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [brandPlugin({ dir })],
    resolve: { alias: [{ find: "@evocaslab/ui/brand.css", replacement: resolve(process.cwd(), "src/brand.css") }] },
    build: {
      write: false,
      minify: false,
      rolldownOptions: { input: join(root, "main.js"), external: ["@evocaslab/ui"] },
    },
  });
  const outputs = (Array.isArray(result) ? result : [result]).flatMap((one) => ("output" in one ? one.output : []));
  const text = (suffix: string): string =>
    outputs
      .filter((file) => file.fileName.endsWith(suffix))
      .map((file) => (file.type === "chunk" ? file.code : String(file.source)))
      .join("\n");
  return { js: text(".js"), css: text(".css") };
}

describe.each(demoKits)("brandPlugin with the $name kit", (kit) => {
  it("builds its colours, the bridge and its mark from one import", async () => {
    writeFileSync(join(root, "tokens.css"), kit.tokens);
    writeFileSync(join(root, "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg"><title>${kit.name}</title></svg>`);
    const { js, css } = await built(".");
    const primary = /--color-primary:\s*([^;]+);/.exec(kit.tokens)?.[1] ?? "no primary";
    expect(css.toLowerCase()).toContain(primary.toLowerCase());
    expect(css).toContain("--ui-primary: var(--color-primary)");
    expect(js).toContain("data:image/svg+xml");
    expect(js).toContain("favicon.svg");
    expect(js).toContain("uiBrandKitKey");
  });

  it("passes the contrast check", () => {
    expect(brandContrastProblems(kit.tokens, bridge)).toEqual([]);
  });
});

describe("brandPlugin", () => {
  it("names the folder when it holds no kit", async () => {
    await expect(built("nowhere")).rejects.toThrow(/no tokens\.css in .*nowhere/);
  });
});
