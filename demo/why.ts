// Rationale records (src/<Component>.why.md) as data: the one parser and the one list of what a "Why" section says.
// The demo page renders the blocks, `renderWhy` writes them into docs/components.md and tests/whyRecords.ts checks the
// records with the same `parseWhy`, so the three cannot differ. Dev-only: not in the package (`yaml` is a
// devDependency, so nothing under src/ may import this file).
import { parse } from "yaml";

export interface WhyRecord {
  component: string;
  status: string;
  replacement?: string;
  since: string;
  why: string;
  requirements: { id: string; text: string; test: string }[];
  a11y: { pattern: string; keyboard: string };
  consumers: string[];
  static_twin: string;
  alternatives_rejected: { option: string; reason: string }[];
  evidence?: string[];
  reopen_when?: string;
  sources: string[];
}

export interface WhyFile {
  record: WhyRecord;
  body: string;
}

/** A paragraph, or an introduced list; every string is inline Markdown. */
export type WhyBlock = { kind: "text"; text: string } | { kind: "list"; intro: string; items: string[] };

// Raw records, read at build time (no Node file access, so it also runs in the browser).
const records = import.meta.glob<string>("../src/**/*.why.md", { eager: true, query: "?raw", import: "default" });

/** Split `---\n<yaml>\n---\n<body>`; undefined when the file has no front matter. */
export function parseWhy(text: string): { data: unknown; body: string } | undefined {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (match === null) return undefined;
  return { data: parse(match[1] ?? "") as unknown, body: (match[2] ?? "").trim() };
}

/** The record of a component, if it has one (tests/whyRecords.test.ts checks every record against the schema). */
export function whyOf(component: string): WhyFile | undefined {
  const text = records[`../src/${component}.why.md`];
  const parsed = text === undefined ? undefined : parseWhy(text);
  return parsed === undefined ? undefined : { record: parsed.data as WhyRecord, body: parsed.body };
}

/** What the "Why" section says, in order. */
export function whyBlocks({ record, body }: WhyFile): WhyBlock[] {
  const text = (value: string): WhyBlock => ({ kind: "text", text: value });
  const blocks = [text(record.why.trim()), ...body.split(/\n{2,}/).filter((part) => part !== "").map(text)];
  blocks.push({
    kind: "list",
    intro: "Requirements (each proved by a test):",
    items: record.requirements.map((r) => `${r.id}: ${r.text} (\`${r.test}\`)`),
  });
  blocks.push(text(`Accessibility: ${record.a11y.pattern}; keyboard: ${record.a11y.keyboard}.`));
  if (record.static_twin !== "none") blocks.push(text(`Static twin: \`${record.static_twin}\`.`));
  if (record.alternatives_rejected.length > 0) {
    blocks.push({
      kind: "list",
      intro: "Rejected alternatives:",
      items: record.alternatives_rejected.map((a) => `${a.option}: ${a.reason}`),
    });
  }
  if (record.evidence !== undefined && record.evidence.length > 0) {
    blocks.push({
      kind: "list",
      intro: "Evidence:",
      items: record.evidence,
    });
  }
  if (record.reopen_when !== undefined && record.reopen_when.trim() !== "") {
    blocks.push(text(`Reopen when: ${record.reopen_when.trim()}`));
  }
  return blocks;
}

/** The "Why" part of a component's entry in docs/components.md. */
export function renderWhy(file: WhyFile): string {
  const out = ["**Why**\n"];
  for (const block of whyBlocks(file)) {
    if (block.kind === "text") out.push(`${block.text}\n`);
    else out.push(`${block.intro}\n`, ...block.items.map((item) => `- ${item}`), "");
  }
  return out.join("\n");
}
