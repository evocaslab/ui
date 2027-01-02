// Every component exported by src/index.ts says why it exists in src/<Component>.why.md (schema: docs/why.schema.json).
// A component without a record fails: there is no exception list.
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { parseWhy, type WhyRecord } from "../demo/why";
import { library } from "../demo/library";
import { isOldForm, whyProblems, whyPath, withoutRecord } from "./whyRecords";

// Ratchet (B-270102-decision-records-that-can-be-wrong): the count of records in the old form may only fall.
const OLD_FORM_LIMIT = 143;

const root = process.cwd();
const exported = Object.entries(library)
  .filter(([, value]) => (value as { __file?: string }).__file !== undefined)
  .map(([name]) => name)
  .sort();

const goodRecord = (component: string): string =>
  readFileSync(whyPath(root, "UiCopyButton"), "utf8").replace("component: UiCopyButton", `component: ${component}`);

describe("component rationale records", () => {
  const temp: string[] = [];
  afterEach(() => {
    for (const dir of temp.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("gives every exported component a record", () => {
    const missing = withoutRecord(root, exported);
    expect(missing, `components need src/<Component>.why.md: ${missing.join(", ")}`).toEqual([]);
  });

  it("has a record that passes the schema and names tests that exist, for every component", () => {
    expect(exported.length).toBeGreaterThanOrEqual(100);
    const problems = exported.flatMap((name) =>
      whyProblems(root, name, readFileSync(whyPath(root, name), "utf8")).map((problem) => `${name}: ${problem}`),
    );
    expect(problems).toEqual([]);
  });

  it("fails a fixture component that has no record", () => {
    expect(withoutRecord(root, [...exported, "UiFixtureWithoutRecord"])).toContain("UiFixtureWithoutRecord");
  });

  it("fails a record that breaks the schema, names a missing test or names another component", () => {
    const good = goodRecord("UiCopyButton");
    expect(whyProblems(root, "UiCopyButton", good)).toEqual([]);
    expect(whyProblems(root, "UiCopyButton", good.replace("status: stable", "status: odd"))).not.toEqual([]);
    expect(whyProblems(root, "UiCopyButton", good.replace("tests/utilities.test.ts", "tests/nope.test.ts"))).toEqual([
      "R1: tests/nope.test.ts does not exist",
    ]);
    expect(whyProblems(root, "UiOther", good)).toEqual(["component is UiCopyButton, the file is for UiOther"]);
    expect(whyProblems(root, "UiCopyButton", "no front matter")).toEqual(["no YAML front matter"]);
    expect(whyProblems(root, "UiCopyButton", `${good}\n- a list item\n`)).toEqual(["body: paragraphs only"]);
  });

  it("fails empty or fake consumers, a since after the first CHANGELOG entry and a test that never names the component", () => {
    const good = goodRecord("UiCopyButton");
    const consumers = (value: string): string => good.replace(/consumers:(\n {2}- .*)+/, `consumers:${value}`);
    expect(whyProblems(root, "UiCopyButton", consumers(" []"))).toEqual([
      "consumers: empty (name a component or a file that uses it)",
    ]);
    expect(whyProblems(root, "UiCopyButton", consumers("\n  - UiNoSuchThing"))).toEqual([
      "consumer UiNoSuchThing: src/UiNoSuchThing.vue does not exist",
    ]);
    expect(whyProblems(root, "UiCopyButton", consumers("\n  - UiTooltip"))).toEqual([
      "consumer UiTooltip: src/UiTooltip.vue does not use UiCopyButton",
    ]);
    expect(whyProblems(root, "UiCopyButton", good.replace(/since: .*/, 'since: "0.70.0"'))).toEqual([
      "since 0.70.0 is later than UiCopyButton's first CHANGELOG entry (0.62.0)",
    ]);
    expect(whyProblems(root, "UiCopyButton", good.replace(/since: .*/, 'since: "9.0.0"'))).toContain(
      "since 9.0.0 is later than the package version",
    );
    // The next minor is only for a component that [Unreleased] introduces.
    expect(whyProblems(root, "UiCopyButton", good.replace(/since: .*/, 'since: "99.0.0"'))).toContain(
      "since 99.0.0 is later than the package version",
    );
    expect(
      whyProblems(root, "UiActionButton", goodRecord("UiActionButton")).filter((problem) => problem.startsWith("since")),
    ).toEqual([]);
    expect(
      whyProblems(root, "UiCopyButton", good.replace("e2e/static-layer.spec.ts", "tests/whyRecords.test.ts")),
    ).toEqual([]);
    expect(whyProblems(root, "UiCopyButton", good.replace("e2e/static-layer.spec.ts", "tests/locale.test.ts"))).toEqual([
      "tests/locale.test.ts never mentions UiCopyButton (or its tag or static twin): it cannot prove the requirement",
    ]);
  });

  it("reads a fixture record from another root", () => {
    const dir = mkdtempSync(join(tmpdir(), "why-"));
    temp.push(dir);
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/UiFixture.why.md"), goodRecord("UiFixture"));
    expect(withoutRecord(dir, ["UiFixture", "UiOther"])).toEqual(["UiOther"]);
    expect(whyProblems(dir, "UiFixture", readFileSync(join(dir, "src/UiFixture.why.md"), "utf8"))).toContain(
      "R1: tests/utilities.test.ts does not exist",
    );
  });

  it("caps the number of records still in the old form (ratchet)", () => {
    const oldForm = exported.filter((name) => {
      const parsed = parseWhy(readFileSync(whyPath(root, name), "utf8"));
      return parsed === undefined || isOldForm(parsed.data as WhyRecord);
    });
    expect(
      oldForm.length,
      `${String(oldForm.length)} records still in the old form (limit ${String(OLD_FORM_LIMIT)}): add alternatives_rejected, evidence and reopen_when (docs/why-format.md)`,
    ).toBeLessThanOrEqual(OLD_FORM_LIMIT);
  });

  it("detects old-form records missing alternatives, evidence or reopen_when", () => {
    const parsed = parseWhy(readFileSync(whyPath(root, "UiColumnsMenu"), "utf8"));
    expect(parsed).toBeDefined();
    const record = parsed?.data as WhyRecord;
    expect(isOldForm(record)).toBe(false);
    expect(isOldForm({ ...record, alternatives_rejected: [] })).toBe(true);
    expect(isOldForm({ ...record, evidence: [] })).toBe(true);
    expect(isOldForm({ ...record, reopen_when: "" })).toBe(true);
  });
});
