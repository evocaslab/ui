// The component catalog as data: for a demo page's exports their purpose (the doc comment of the file), props (name,
// type, default, required), events and slots, read from the components themselves, and their rationale record. The demo
// page renders it and tests/components.test.ts writes docs/components.md from it, so the two cannot differ. Dev-only:
// not in the package.
import { library } from "./library";
import type { DemoPage } from "./registry";
import { whyOf, type WhyFile } from "./why";

// Raw sources of src/, read at build time (no Node file access, so it also runs in the browser).
const sources = import.meta.glob<string>("../src/**/*.{vue,ts}", { eager: true, query: "?raw", import: "default" });

export interface PropDoc {
  name: string;
  type: string;
  default: string;
  required: boolean;
}
export interface ComponentDoc {
  name: string;
  purpose: string;
  /** From the lines `Use instead of: …` and `Never combine with: …` of the doc comment. */
  useInsteadOf: string[];
  neverCombineWith: string[];
  props: PropDoc[];
  events: string[];
  slots: string[];
  why: WhyFile | undefined;
}

/** `../src/forms` + `./x` -> `../src/forms/x`. */
function join(file: string, relative: string): string {
  const parts = file.split("/").slice(0, -1);
  for (const part of relative.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  return parts.join("/");
}

interface PropOption {
  type?: unknown;
  required?: boolean;
  default?: unknown;
}
interface Runtime {
  __file?: string;
  __name?: string;
  props?: Record<string, PropOption | unknown>;
  emits?: string[] | Record<string, unknown>;
}

export const kebab = (name: string): string => name.replaceAll(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function typeName(type: unknown): string {
  if (Array.isArray(type)) return type.map(typeName).join(" | ");
  if (typeof type === "function") return type.name.toLowerCase();
  return "any";
}

function defaultText(option: PropOption): string {
  if (!("default" in option)) return option.type === Boolean ? "false" : "";
  const value = option.default;
  if (value === undefined || option.type === Function) return "";
  if (typeof value === "function" && option.type !== Function) return "(computed)";
  return JSON.stringify(value);
}


/** The text between the angle brackets after `marker`, balanced. */
function balanced(source: string, at: { start: number; open: string; close: string }): string {
  const { start, open, close } = at;
  let depth = 0;
  for (let i = start; i < source.length; i += 1) {
    if (source[i] === open) depth += 1;
    else if (source[i] === close && !(close === ">" && source[i - 1] === "=")) {
      depth -= 1;
      if (depth === 0) return source.slice(start + 1, i);
    }
  }
  return "";
}

/** `text` cut at every `separators` character that is outside all brackets. */
function split(text: string, separators: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  let previous = "";
  for (const char of text) {
    if ("{[(<".includes(char)) depth += 1;
    if ("}])>".includes(char) && !(char === ">" && previous === "=")) depth -= 1;
    if (depth === 0 && separators.includes(char)) {
      parts.push(current);
      current = "";
    } else current += char;
    previous = char;
  }
  parts.push(current);
  return parts;
}

/** The members of one `{ … }` body as name -> type text. */
function members(body: string, types: Map<string, string>): void {
  const code = body.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/^\s*\/\/.*$/gm, "");
  for (const part of split(code, ";,")) {
    const match = /^\s*([A-Za-z_$][\w$]*)\??\s*:\s*([\s\S]+?)\s*$/.exec(part);
    if (match?.[1] && match[2]) types.set(match[1], match[2].replaceAll(/\s+/g, " "));
  }
}

/** Every arm of a union gives each of its names a type; a name shows the distinct ones, `never` left out. */
function union(arms: string[], from: { source: string; file: string }, types: Map<string, string>): void {
  const found = new Map<string, Set<string>>();
  for (const arm of arms) {
    const own = new Map<string, string>();
    collect(arm, from, own);
    for (const [name, type] of own) {
      const seen = found.get(name) ?? new Set<string>();
      if (type !== "never") seen.add(type);
      found.set(name, seen);
    }
  }
  for (const [name, seen] of found) types.set(name, [...seen].join(" | "));
}

/** Collect the members of a type expression: `{…}` literals, `A & B`, `A | B`, `(…)` and named interfaces (here or imported). */
function collect(expression: string, from: { source: string; file: string }, types: Map<string, string>): void {
  const { source, file } = from;
  const arms = split(expression, "|").filter((arm) => arm.trim() !== "");
  if (arms.length > 1) {
    union(arms, from, types);
    return;
  }
  for (const piece of split(arms[0] ?? "", "&").map((text) => text.trim())) {
    if (piece.startsWith("(")) {
      collect(balanced(piece, { start: 0, open: "(", close: ")" }), from, types);
      continue;
    }
    if (piece.startsWith("{")) {
      members(balanced(piece, { start: 0, open: "{", close: "}" }), types);
      continue;
    }
    const name = /^[A-Za-z_$][\w$]*/.exec(piece)?.[0];
    if (!name) continue;
    const decl = new RegExp(`(?:interface\\s+${name}\\b([^{]*)|type\\s+${name}\\s*=\\s*)\\{`).exec(source);
    if (decl) {
      const extended = /extends\s+([\w$, ]+)/.exec(decl[1] ?? "")?.[1];
      for (const parent of extended?.split(",") ?? []) collect(parent.trim(), from, types);
      members(balanced(source, { start: decl.index + decl[0].length - 1, open: "{", close: "}" }), types);
      continue;
    }
    const imported = new RegExp(`import\\s+type\\s*\\{[^}]*\\b${name}\\b[^}]*\\}\\s*from\\s*"(\\.[^"]+)"`).exec(source);
    if (imported?.[1]) {
      const target = join(file, imported[1]);
      const text = sources[`${target}.ts`];
      if (text !== undefined) collect(name, { source: text, file: target }, types);
    }
  }
}

/** Prop name -> its TypeScript type, read from the `defineProps<…>()` argument. */
export function tsTypes(source: string, file: string): Map<string, string> {
  const types = new Map<string, string>();
  const at = source.indexOf("defineProps<");
  if (at >= 0) collect(
      balanced(source, { start: at + "defineProps".length, open: "<", close: ">" }),
      { source, file },
      types,
    );
  return types;
}

const HINT = /^(Use instead of|Never combine with):\s*(.+)$/;

/** The doc comment of the file: its text as the purpose, and its composition hint lines (convention: docs/README.md). */
function docComment(source: string): { purpose: string; useInsteadOf: string[]; neverCombineWith: string[] } {
  const block = /\/\*\*([\s\S]*?)\*\//.exec(source)?.[1] ?? "";
  const lines = block.split("\n").map((line) => line.replace(/^\s*\* ?/, "").trim());
  const hints = lines.map((line) => HINT.exec(line));
  const of = (kind: string): string[] => hints.flatMap((hint) => (hint?.[1] === kind && hint[2] ? [hint[2]] : []));
  const text = lines.filter((_, i) => hints[i] === null).join(" ").replaceAll(/\s+/g, " ").trim();
  return { purpose: text, useInsteadOf: of("Use instead of"), neverCombineWith: of("Never combine with") };
}

function slotsOf(source: string): string[] {
  const template = source.slice(source.indexOf("<template>"));
  const names = new Set<string>();
  for (const match of template.matchAll(/<slot\b([^>]*)>/g)) {
    // A bare bound name (`:name="slot"`) only forwards: there is no name to list. A template literal says the shape.
    if (/:name="[^"`]*"/.test(match[1] ?? "")) continue;
    names.add(/\bname="([^"]+)"/.exec(match[1] ?? "")?.[1] ?? "default");
  }
  return [...names];
}


export function componentDoc(name: string): ComponentDoc | undefined {
  const component = (library as Record<string, unknown>)[name] as Runtime | undefined;
  if (component?.__file === undefined || !component.__file.endsWith(".vue")) return undefined;
  const file = `../src/${name}.vue`;
  const source = sources[file] ?? "";
  const declared = tsTypes(source, file);
  const props = Object.entries(component.props ?? {})
    .filter(([prop]) => !prop.endsWith("Modifiers"))
    .map(([prop, raw]) => {
      const option = (typeof raw === "object" && raw !== null && !Array.isArray(raw) ? raw : { type: raw }) as PropOption;
      return {
        name: kebab(prop),
        type: declared.get(prop) ?? typeName(option.type),
        default: defaultText(option),
        required: option.required === true,
      };
    });
  const emits = Array.isArray(component.emits) ? component.emits : Object.keys(component.emits ?? {});
  const { purpose, useInsteadOf, neverCombineWith } = docComment(source);
  return { name, purpose, useInsteadOf, neverCombineWith, props, events: emits, slots: slotsOf(source), why: whyOf(name) };
}

/** The components a page exports (plain functions and types are not components). */
export function pageComponents(page: DemoPage): ComponentDoc[] {
  return page.exports.map(componentDoc).filter((doc): doc is ComponentDoc => doc !== undefined);
}

/** Every `export interface` and `export type` of src/: name -> its shape as one line of TypeScript, comments removed. */
function exportedShapes(): Map<string, string> {
  const shapes = new Map<string, string>();
  for (const text of Object.values(sources)) {
    const code = text.replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/^\s*\/\/.*$/gm, "");
    for (const match of code.matchAll(/export\s+(interface|type)\s+([A-Za-z_$][\w$]*)([^{=]*)(=|\{)/g)) {
      const [, kind, name, head, end] = match;
      if (name === undefined || shapes.has(name)) continue;
      const at = match.index + match[0].length;
      let shape: string;
      if (kind === "interface") {
        const body = balanced(code, { start: at - 1, open: "{", close: "}" });
        const extended = /extends\s+([\w$, <>]+)/.exec(head ?? "")?.[1];
        shape = `${extended === undefined ? "" : `extends ${extended.trim()} `}{ ${body} }`;
      } else if (end === "=") shape = split(code.slice(at), ";")[0] ?? "";
      else continue;
      shapes.set(name, shape.replaceAll(/\s+/g, " ").trim());
    }
  }
  return shapes;
}

/** The text of `defineProps<…>()` and `defineEmits<…>()` of a component source: where its types are named. */
function declaredTypes(source: string): string {
  return ["defineProps<", "defineEmits<"]
    .map((marker) => {
      const at = source.indexOf(marker);
      return at < 0 ? "" : balanced(source, { start: at + marker.length - 1, open: "<", close: ">" });
    })
    .join(" ");
}

/** Name -> shape of every exported type that a prop or an event of the components `names` refers to, also through the shapes. */
export function typeShapes(names: string[]): Record<string, string> {
  const shapes = exportedShapes();
  const found = new Map<string, string>();
  const visit = (text: string): void => {
    for (const word of text.match(/\b[A-Z][\w$]*/g) ?? []) {
      const shape = shapes.get(word);
      if (shape === undefined || found.has(word)) continue;
      found.set(word, shape);
      visit(shape);
    }
  };
  for (const name of names) visit(declaredTypes(sources[`../src/${name}.vue`] ?? ""));
  return Object.fromEntries([...found].sort(([a], [b]) => a.localeCompare(b)));
}
