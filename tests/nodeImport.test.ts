// @vitest-environment node
// A consumer's test runner may load the package's `.js` files with plain Node, which does not guess extensions the way
// Vite does. So each one is imported here by a bare `node`. `src/static/` holds classic browser scripts, not modules.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const SOURCE = join(process.cwd(), "src");
const modules = readdirSync(SOURCE, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".js") && !file.startsWith("static"))
  .sort();

it("finds the JavaScript modules", () => {
  expect(modules).toContain(join("theme", "appearanceCore.js"));
});

it.each(modules)("plain Node loads %s", (file) => {
  const code = `await import(${JSON.stringify(pathToFileURL(join(SOURCE, file)).href)})`;
  expect(() => execFileSync(process.execPath, ["--input-type=module", "--eval", code], { stdio: "pipe" })).not.toThrow();
});
