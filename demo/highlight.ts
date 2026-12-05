// Build-time syntax highlighting for the demo's example sources (B-261129-docs-code-highlight). `import x from
// "./File.vue?highlight"` returns the file's source as HTML (token spans only, no `<pre>`), made by Shiki while Vite
// builds: the demo ships no highlighter. Shiki is a dev dependency of this repo, never of the published package.
// Colours are CSS variables (`--sh-*`) that `demo/src/CodeBlock.vue` sets per theme, so one output serves light, dark
// and forced colours.
import { readFile } from "node:fs/promises";

import { createCssVariablesTheme, createHighlighter, type Highlighter } from "shiki";
import type { Plugin } from "vite";

const theme = createCssVariablesTheme({ name: "ui-demo", variablePrefix: "--sh-", variableDefaults: {}, fontStyle: false });

const LANGS: Record<string, string> = { ".vue": "vue", ".ts": "ts", ".css": "css" };
const SUFFIX = "?highlight";
// A virtual id, not `X.vue?highlight`: the Vue plugin would claim any id that ends in `.vue` plus a query.
const VIRTUAL = "\0ui-highlight:";
// The id ends in `.js`, so no other plugin (a `.txt` is an asset to Vite) treats the generated module as file content.
const ID_END = ".js";

let highlighter: Promise<Highlighter> | undefined;

/** The shared Shiki instance, created on first use. */
function shiki(): Promise<Highlighter> {
  highlighter ??= createHighlighter({ themes: [theme], langs: Object.values(LANGS) });
  return highlighter;
}

/** Highlight `code` as `lang`; only the token markup inside `<code>` is returned. */
export async function highlightToHtml(code: string, lang: string): Promise<string> {
  const html = (await shiki()).codeToHtml(code, { lang, theme: "ui-demo" });
  const inner = /<code[^>]*>([\s\S]*)<\/code>/u.exec(html)?.[1];
  if (inner === undefined) throw new Error(`Shiki returned no <code> element for ${lang}`);
  return inner;
}

/** Vite plugin: the `?highlight` query on a `.vue`, `.ts` or `.css` file. */
export function highlightPlugin(): Plugin {
  return {
    name: "ui-demo-highlight",
    enforce: "pre",
    resolveId(source, importer) {
      if (!source.endsWith(SUFFIX)) return null;
      return this.resolve(source.slice(0, -SUFFIX.length), importer, { skipSelf: true }).then((resolved) =>
        resolved === null ? null : `${VIRTUAL}${resolved.id}${ID_END}`,
      );
    },
    async load(id) {
      if (!id.startsWith(VIRTUAL)) return null;
      const file = id.slice(VIRTUAL.length, -ID_END.length);
      // A snippet file is named for its language plus `.txt` (`use.vue.txt`), so no tool treats it as code.
      const name = file.endsWith(".txt") ? file.slice(0, -".txt".length) : file;
      const lang = LANGS[name.slice(name.lastIndexOf("."))];
      if (lang === undefined) throw new Error(`No highlight language for ${file}`);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(await highlightToHtml((await readFile(file, "utf8")).trimEnd(), lang))};`;
    },
  };
}
