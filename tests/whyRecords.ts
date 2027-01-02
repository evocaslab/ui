// Checks of the rationale records (src/<Component>.why.md): the front matter against docs/why.schema.json and the
// exported components without a record. Parsing and rendering are in demo/why.ts. Dev-only: not in the package.
import Ajv from "ajv";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { parseWhy, type WhyRecord } from "../demo/why";
import schema from "../docs/why.schema.json";

const validate = new Ajv({ allErrors: true }).compile<WhyRecord>(schema);

export function whyPath(root: string, component: string): string {
  return resolve(root, "src", `${component}.why.md`);
}

const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

const mentions = (text: string, names: string[]): boolean => names.some((n) => new RegExp(`(?<![A-Za-z0-9-])${n}(?![A-Za-z0-9])`).test(text));

const versionParts = (version: string): number[] => version.split(".").map(Number);

/** Negative, zero or positive like a comparator, for dotted numeric versions. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [versionParts(a), versionParts(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

function packageVersion(root: string): string {
  if (!existsSync(resolve(root, "package.json"))) return "999.0.0";
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as { version: string };
  return pkg.version;
}

/** The oldest released CHANGELOG section that names the component (the file lists the newest first), if any. */
function firstChangelogVersion(root: string, component: string): string | undefined {
  const path = resolve(root, "CHANGELOG.md");
  if (!existsSync(path)) return undefined;
  let section: string | undefined;
  let first: string | undefined;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const heading = /^## (?:\[(\d+\.\d+\.\d+)\]|(.*))/.exec(line);
    if (heading) section = heading[1];
    else if (section !== undefined && mentions(line, [component])) first = section;
  }
  return first;
}

/** Whether `component` is new in this unreleased minor: `since` is the next one and `[Unreleased]` names it. */
function comesNext(root: string, component: string, since: string): boolean {
  const [major, minor] = packageVersion(root).split(".").map(Number);
  const path = resolve(root, "CHANGELOG.md");
  if (since !== `${major}.${(minor ?? 0) + 1}.0` || !existsSync(path)) return false;
  const unreleased = /^## \[Unreleased\]$([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(readFileSync(path, "utf8"))?.[1];
  return unreleased !== undefined && mentions(unreleased, [component]);
}

/**
 * Problems of one record's text: schema errors, a name that differs from its file, a test file that does not exist, a
 * body with block Markdown (the docs site shows the body as paragraphs with inline Markdown only).
 */
export function whyProblems(root: string, component: string, text: string): string[] {
  const parsed = parseWhy(text);
  if (parsed === undefined) return ["no YAML front matter"];
  const data: unknown = parsed.data;
  if (!validate(data)) {
    return (validate.errors ?? []).map((error) => `${error.instancePath || "/"} ${error.message ?? "invalid"}`);
  }
  const record = data;
  const problems: string[] = [];
  if (record.component !== component) problems.push(`component is ${record.component}, the file is for ${component}`);
  for (const requirement of record.requirements) {
    if (!existsSync(resolve(root, requirement.test))) problems.push(`${requirement.id}: ${requirement.test} does not exist`);
  }
  if (record.component !== component) return problems;
  const vue = resolve(root, "src", `${component}.vue`);
  const rootClasses = existsSync(vue) ? (/class="(ui-[a-z-]+)/.exec(readFileSync(vue, "utf8")) ?? []).slice(1) : [];
  // What a test may call the component: its name, its tag, the root class of its template, or its static twin's file.
  const names = [
    component,
    component.replace(/^Ui/, ""),
    kebab(component),
    ...rootClasses,
    ...(record.static_twin.match(/[A-Za-z][\w/.-]*[-/.][\w/.-]*/g) ?? []).map((word) => word.replace(/^.*\//, "")),
    record.static_twin,
  ].filter((n) => n !== "");
  for (const test of new Set(record.requirements.map((requirement) => requirement.test))) {
    if (existsSync(resolve(root, test)) && !mentions(readFileSync(resolve(root, test), "utf8"), names)) {
      problems.push(`${test} never mentions ${component} (or its tag or static twin): it cannot prove the requirement`);
    }
  }
  if (record.consumers.length === 0) problems.push("consumers: empty (name a component or a file that uses it)");
  for (const consumer of record.consumers) {
    const file = consumer.includes("/") ? consumer : `src/${consumer}.vue`;
    if (!existsSync(resolve(root, file))) problems.push(`consumer ${consumer}: ${file} does not exist`);
    else if (!mentions(readFileSync(resolve(root, file), "utf8"), [component])) {
      problems.push(`consumer ${consumer}: ${file} does not use ${component}`);
    }
  }
  const first = firstChangelogVersion(root, component);
  if (first !== undefined && compareVersions(record.since, first) > 0) {
    problems.push(`since ${record.since} is later than ${component}'s first CHANGELOG entry (${first})`);
  }
  if (compareVersions(record.since, packageVersion(root)) > 0 && !comesNext(root, component, record.since)) {
    problems.push(`since ${record.since} is later than the package version`);
  }
  if (/^\s*(?:#{1,6} |[-*+] |\d+\. |> |\||```)/m.test(parsed.body)) problems.push("body: paragraphs only");
  return problems;
}

/** Whether a record still uses the old form (missing a rejected alternative, evidence, or reopen_when). */
export function isOldForm(record: WhyRecord): boolean {
  return (
    record.alternatives_rejected.length === 0 ||
    record.evidence === undefined ||
    record.evidence.length === 0 ||
    record.reopen_when === undefined ||
    record.reopen_when.trim() === ""
  );
}

/** The components that have no record file. */
export function withoutRecord(root: string, components: string[]): string[] {
  return components.filter((name) => !existsSync(whyPath(root, name)));
}
