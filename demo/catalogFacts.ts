// What the catalog says about a component beyond its API, read from the code: which optional peers it needs (`requires`),
// how mature it is (`status` and `since`, from its rationale record) and what sort of part it is (`family`). Dev-only:
// not in the package.
import type { DemoGroup } from "./registry";
import { whyOf } from "./why";

const sources = import.meta.glob<string>("../src/**/*.{vue,ts,js}", { eager: true, query: "?raw", import: "default" });

/** The optional peers a part can need; `vue` is needed by every part and is not listed. */
export const PEERS = ["vuetify", "vue-router", "leaflet"] as const;
export type Peer = (typeof PEERS)[number];

const EXTENSIONS = ["", ".ts", ".js", ".vue", "/index.ts", "/index.js"];

function join(file: string, relative: string): string {
  const parts = file.split("/").slice(0, -1);
  for (const part of relative.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return parts.join("/");
}

/** `import type …`, `export type …` and `{ type A, type B }` are erased by the compiler and need nothing at run time. */
function typesOnly(clause: string): boolean {
  const text = clause.trim();
  if (/^type\s+[\w{*]/.test(text)) return true;
  const named = /^\{([\s\S]*)\}$/.exec(text)?.[1];
  if (named === undefined) return false;
  const names = named.split(",").map((name) => name.trim()).filter((name) => name !== "");
  return names.length > 0 && names.every((name) => name.startsWith("type "));
}

/** The modules a source file loads at run time. */
export function runtimeImports(source: string): string[] {
  // Comments quote imports in their examples. Only comments that start a line: a glob string holds `/*` too.
  const code = source.replaceAll(/^[ \t]*\/\*[\s\S]*?\*\//gm, "").replaceAll(/^[ \t]*\/\/.*$/gm, "");
  const found: string[] = [];
  for (const match of code.matchAll(/^[ \t]*(?:import|export)\s+([\w*${},\s]+?)\s+from\s*["']([^"']+)["']/gm)) {
    if (!typesOnly(match[1] ?? "") && match[2] !== undefined) found.push(match[2]);
  }
  for (const match of code.matchAll(/^[ \t]*import\s*["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)(?!\.[A-Z])/gm)) {
    const specifier = match[1] ?? match[2];
    if (specifier !== undefined) found.push(specifier);
  }
  return found;
}

/** Whether the template of a single-file component uses a Vuetify tag (`<v-btn>`). */
export function hasVuetifyTag(source: string): boolean {
  const start = source.indexOf("<template>");
  if (start < 0) return false;
  // A comment is matched as one piece, so a tag quoted inside it does not count.
  return [...source.slice(start).matchAll(/<!--[\s\S]*?-->|<v-[a-z]/g)].some(([found]) => !found.startsWith("<!--"));
}

const packageOf = (specifier: string): string => specifier.split("/")[0] ?? specifier;

/** The optional peers that `file` needs, through every local module it loads, in the order of `PEERS`. */
export function requiresOfFile(file: string, files: Record<string, string> = sources): Peer[] {
  const seen = new Set<string>();
  const found = new Set<Peer>();
  const queue = [file];
  for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
    const text = files[next];
    if (seen.has(next) || text === undefined) continue;
    seen.add(next);
    if (next.endsWith(".vue") && hasVuetifyTag(text)) found.add("vuetify");
    for (const specifier of runtimeImports(text)) {
      if (specifier.startsWith(".")) {
        const base = join(next, specifier);
        const local = EXTENSIONS.map((extension) => base + extension).find((path) => files[path] !== undefined);
        if (local !== undefined) queue.push(local);
      } else {
        const peer = PEERS.find((name) => name === packageOf(specifier));
        if (peer !== undefined) found.add(peer);
      }
    }
  }
  return PEERS.filter((peer) => found.has(peer));
}

export const requiresOf = (component: string): Peer[] => requiresOfFile(`../src/${component}.vue`);

export const FAMILIES = [
  "field",
  "dialog",
  "list",
  "page",
  "shell",
  "auth",
  "notice",
  "chart",
  "dashboard",
  "help",
  "layout",
  "helper",
] as const;
export type Family = (typeof FAMILIES)[number];

// The name says what a part is more reliably than the demo page it sits on; the page's group decides the rest.
const BY_NAME: readonly (readonly [RegExp, Family])[] = [
  [/Field$|^UiFileInput$|^UiAddressSearch$|^UiPointPicker$|^UiEntityFields$/, "field"],
  [/Dialog$|^UiConfirmHost$/, "dialog"],
  [/Notice$|Banner$|^UiToast|Snack$|^UiUpdatePrompt$|^UiErrorPage$|^RouteAnnouncer$/, "notice"],
  [/^UiPage(?!Help)|^UiSettingsCard$|^UiTextRow$/, "page"],
  [/Chart|^UiSparkline$|^UiDiagram$|^UiZoomBox$/, "chart"],
  [/Dashboard$|^UiStatCard$|^UiQuadrantBoard$/, "dashboard"],
  [/^UiList|^UiDataTable$/, "list"],
];

const BY_GROUP: Record<DemoGroup, Family> = {
  Layout: "layout",
  "App shell": "shell",
  "Forms and inputs": "field",
  "Account and security": "auth",
  Dialogs: "dialog",
  "Notices and status": "notice",
  "Help and guidance": "help",
  "Lists and data": "list",
  Dashboards: "dashboard",
  Helpers: "helper",
};

export function familyOf(component: string, group: DemoGroup): Family {
  return BY_NAME.find(([pattern]) => pattern.test(component))?.[1] ?? BY_GROUP[group];
}

export interface Facts {
  requires: Peer[];
  status: string;
  since: string;
  family: Family;
}

export function factsOf(component: string, group: DemoGroup): Facts {
  const record = whyOf(component)?.record;
  return {
    requires: requiresOf(component),
    status: record?.status ?? "",
    since: record?.since ?? "",
    family: familyOf(component, group),
  };
}
