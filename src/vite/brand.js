// The app's Brandforge kit as one module: `import brand from "virtual:ui-brand"; app.use(brand);` brings the kit's
// colours and fonts (`tokens.css`, then `brand.css`) and its pictures for `UiBrand`. Types: `client.d.ts`.
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const ID = "virtual:ui-brand";
const RESOLVED = `\0${ID}`;
const PICTURES = ["mark.svg", "favicon.svg", "mark-dark.svg", "lockup.svg", "lockup-dark.svg"];

/** @param {{ dir?: string }} [options] `dir`: the kit's generated folder, from the Vite root. */
export function brandPlugin(options = {}) {
  let dir = "";
  return {
    name: "evocaslab-ui-brand",
    configResolved(config) {
      dir = resolve(config.root, options.dir ?? "brand/generated");
    },
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      const tokens = resolve(dir, "tokens.css");
      if (!existsSync(tokens)) throw new Error(`brandPlugin: no tokens.css in ${dir}; set the "dir" option to the kit's generated folder`);
      const pictures = PICTURES.map((name) => resolve(dir, name)).filter((path) => existsSync(path));
      return [
        `import ${JSON.stringify(tokens)};`,
        `import "@evocaslab/ui/brand.css";`,
        `import { brandKit, uiBrandKitKey } from "@evocaslab/ui";`,
        ...pictures.map((path, index) => `import picture${index} from ${JSON.stringify(`${path}?url`)};`),
        `export const kit = brandKit({ ${pictures.map((path, index) => `${JSON.stringify(path)}: picture${index}`).join(", ")} });`,
        `export default { install(app) { app.provide(uiBrandKitKey, kit); } };`,
      ].join("\n");
    },
  };
}
