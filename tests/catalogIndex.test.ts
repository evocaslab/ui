// docs/components.index.json is what an agent reads to pick a part: it must stay small and a job said in everyday words
// must lead to the right component. It reads the committed file (tests/components.test.ts keeps it current).
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { findParts, type CatalogIndex } from "../demo/catalogIndex";
import { JOBS } from "../demo/jobs";

const file = resolve(process.cwd(), "docs/components.index.json");

// Each sentence is what a person building a screen would say, and the part that does that job.
const SENTENCES: readonly (readonly [string, string])[] = [
  ["ask before deleting a record", "UiConfirmDialog"],
  ["pick one value from five", "UiSelectField"],
  ["pick one from a long list of customers by typing", "UiComboboxField"],
  ["choose several values as chips", "UiMultiSelectField"],
  ["type a password with a reveal button", "UiPasswordField"],
  ["type a number", "UiNumberField"],
  ["turn a setting on or off with a switch", "UiCheckboxField"],
  ["pick a calendar date", "UiDateField"],
  ["drop files to upload them", "UiFileInput"],
  ["find an address", "UiAddressSearch"],
  ["add and remove tags", "UiTagsField"],
  ["a dialog with a few fields to add an item", "UiFormDialog"],
  ["import a CSV file and check it first", "UiImportDialog"],
  ["export the list to CSV", "UiListExport"],
  ["show records as a table with filters", "UiListView"],
  ["numbered page buttons under the rows", "UiListPager"],
  ["bulk actions on the selected rows", "UiSelectionBar"],
  ["a warning notice inside the page", "UiBanner"],
  ["a short pop-up message after saving", "UiToastHost"],
  ["a page for not found errors", "UiErrorPage"],
  ["tell the person the browser is offline", "UiOfflineBanner"],
  ["copy a token to the clipboard", "UiCopyButton"],
  ["show how long ago it happened", "UiRelativeTime"],
  ["the menu and top bar of signed-in screens", "UiAppShell"],
  ["switch between light and dark theme", "UiThemeSwitch"],
  ["pick the interface language", "UiLanguageSwitch"],
  ["sign in with password or passkey and a second factor", "UiSignInFlow"],
  ["a bar chart", "UiChart"],
  ["one big number with a label on the dashboard", "UiStatCard"],
  ["who changed what and when", "UiAuditLog"],
];

describe("catalog index", () => {
  const index = JSON.parse(readFileSync(file, "utf8")) as CatalogIndex;

  it("is under 20 KB, so an agent can read it whole", () => {
    expect(statSync(file).size).toBeLessThan(20 * 1024);
  });

  it("has one line per component with its job", () => {
    const listed = Object.values(index.families).flatMap((members) => Object.keys(members));
    expect(listed.sort()).toEqual(Object.keys(JOBS).sort());
  });

  it("has 30 job sentences", () => {
    expect(new Set(SENTENCES.map(([sentence]) => sentence)).size).toBe(30);
  });

  it.each(SENTENCES)("finds the part for: %s", (sentence, expected) => {
    expect(findParts(index, sentence)).toContain(expected);
  });
});
