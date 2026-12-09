// Every component exported by src/index.ts says why it exists in src/<Component>.why.md (schema: docs/why.schema.json).
// A ratchet list (tests/whyRatchet.json) holds the components without a record today: it may only shrink, so a new
// component needs its record at once. `UPDATE_WHY_RATCHET=1 npx vitest run tests/whyRecords.test.ts` rewrites the list
// after records were added (it refuses to add a name).
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import * as library from "../src";
import { whyProblems, whyPath, withoutRecord } from "./whyRecords";

const root = process.cwd();
const ratchetFile = join(root, "tests/whyRatchet.json");
const exported = Object.entries(library)
  .filter(([, value]) => (value as { __file?: string }).__file !== undefined)
  .map(([name]) => name)
  .sort();

interface Ratchet {
  count: number;
  components: string[];
}
const ratchet = JSON.parse(readFileSync(ratchetFile, "utf8")) as Ratchet;

const goodRecord = (component: string): string =>
  readFileSync(whyPath(root, "UiCopyButton"), "utf8").replace("component: UiCopyButton", `component: ${component}`);

describe("component rationale records", () => {
  const temp: string[] = [];
  afterEach(() => {
    for (const dir of temp.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it("gives every exported component a record, except the ratchet list", () => {
    const missing = withoutRecord(root, exported);
    if (process.env.UPDATE_WHY_RATCHET === "1") {
      const added = missing.filter((name) => !ratchet.components.includes(name));
      expect(added, "the ratchet list may only shrink").toEqual([]);
      writeFileSync(ratchetFile, `${JSON.stringify({ count: missing.length, components: missing }, null, 2)}\n`);
      return;
    }
    const added = missing.filter((name) => !ratchet.components.includes(name));
    expect(added, `new components need src/<Component>.why.md: ${added.join(", ")}`).toEqual([]);
    const stale = ratchet.components.filter((name) => !missing.includes(name));
    expect(stale, "these have a record now: remove them from tests/whyRatchet.json (UPDATE_WHY_RATCHET=1)").toEqual([]);
    expect(ratchet.count).toBe(ratchet.components.length);
  });

  it("has a record that passes the schema and names tests that exist, for every record file", () => {
    const withRecord = exported.filter((name) => !ratchet.components.includes(name));
    expect(withRecord.length).toBeGreaterThanOrEqual(5);
    for (const name of withRecord) {
      const text = readFileSync(whyPath(root, name), "utf8");
      expect(whyProblems(root, name, text), name).toEqual([]);
    }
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
});
