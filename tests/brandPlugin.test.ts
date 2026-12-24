// @vitest-environment node
// `brandPlugin`: one import of `virtual:ui-brand` builds a kit's colours, fonts and pictures into the app, for two
// different kits, and each kit passes the contrast check against `brand.css`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { demoKits } from "../demo/brandKits";
import { brandContrastProblems } from "../src/testing";

const bridge = readFileSync(resolve(process.cwd(), "src/brand.css"), "utf-8");
// Vitest returns empty CSS for `?raw`, so the library's own kit is read from disk.
const ownTokens = readFileSync(resolve(process.cwd(), "brand/generated/tokens.css"), "utf-8");
const kits = demoKits.map((kit) => (kit.id === "amber" ? { ...kit, tokens: ownTokens } : kit));

// Rolldown refuses its options from inside Vitest's VM, so the build runs in plain node, as an app's does.
const SCRIPT = `
  import { resolve } from "node:path";
  import { build } from "vite";
  import { brandPlugin } from ${JSON.stringify(pathToFileURL(resolve(process.cwd(), "src/vite/index.js")).href)};
  const [root, dir, bridge] = process.argv.slice(1);
  const result = await build({
    root,
    configFile: false,
    logLevel: "silent",
    plugins: [brandPlugin({ dir })],
    resolve: { alias: [{ find: "@evocaslab/ui/brand.css", replacement: bridge }] },
    build: { write: false, minify: false, rolldownOptions: { input: resolve(root, "main.js"), external: ["@evocaslab/ui"] } },
  });
  const files = [result].flat().flatMap((one) => one.output);
  const text = (suffix) => files.filter((file) => file.fileName.endsWith(suffix)).map((file) => file.code ?? String(file.source)).join(" ");
  process.stdout.write(JSON.stringify({ js: text(".js"), css: text(".css") }));
`;

let root = "";

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "ui-brand-"));
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/** The built app of `main.js`, its script and style as text. The library's script stays outside the bundle. */
function built(dir: string): { js: string; css: string } {
  writeFileSync(join(root, "main.js"), `import brand, { kit } from "virtual:ui-brand";\nglobalThis.app = [brand, kit];\n`);
  const args = ["--input-type=module", "-e", SCRIPT, root, dir, resolve(process.cwd(), "src/brand.css")];
  return JSON.parse(execFileSync(process.execPath, args, { encoding: "utf-8", stdio: "pipe" })) as { js: string; css: string };
}

describe.each(kits)("brandPlugin with the $name kit", (kit) => {
  it("builds its colours, the bridge and its mark from one import", () => {
    writeFileSync(join(root, "tokens.css"), kit.tokens);
    writeFileSync(join(root, "favicon.svg"), `<svg xmlns="http://www.w3.org/2000/svg"><title>${kit.name}</title></svg>`);
    const { js, css } = built(".");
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
  it("names the folder when it holds no kit", () => {
    expect(() => built("nowhere")).toThrow(/no tokens\.css in .*nowhere/);
  });
});
