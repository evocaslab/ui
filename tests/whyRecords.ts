// Checks of the rationale records (src/<Component>.why.md): the front matter against docs/why.schema.json and the
// exported components without a record. Parsing and rendering are in demo/why.ts. Dev-only: not in the package.
import Ajv from "ajv";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { parseWhy, type WhyRecord } from "../demo/why";
import schema from "../docs/why.schema.json";

const validate = new Ajv({ allErrors: true }).compile<WhyRecord>(schema);

export function whyPath(root: string, component: string): string {
  return resolve(root, "src", `${component}.why.md`);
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
  if (/^\s*(?:#{1,6} |[-*+] |\d+\. |> |\||```)/m.test(parsed.body)) problems.push("body: paragraphs only");
  return problems;
}

/** The components that have no record file. */
export function withoutRecord(root: string, components: string[]): string[] {
  return components.filter((name) => !existsSync(whyPath(root, name)));
}
