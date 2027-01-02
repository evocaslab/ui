import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref } from "vue";

import { UiImportDialog, UserFacingError } from "../src";
import type { ImportCheck } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const text = (selector: string): string => document.querySelector(selector)?.textContent?.trim() ?? "";
const runButton = (): HTMLButtonElement => {
  const found = document.querySelector<HTMLButtonElement>("[data-testid=import-run]");
  if (found === null) throw new Error("import button missing");
  return found;
};

async function pickFile(): Promise<void> {
  const input = document.querySelector<HTMLInputElement>("input[type=file]");
  if (input === null) throw new Error("file input missing");
  const file = new File(["a"], "people.csv", { type: "text/csv" });
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  input.dispatchEvent(new Event("change", { bubbles: true }));
  await flushPromises();
}

function mountDialog(check: (file: File) => Promise<ImportCheck>, importer: (file: File) => Promise<void> = () => Promise.resolve(), max = 50) {
  const open = ref(true);
  const imported = vi.fn();
  mountAttached(
    defineComponent({
      setup: () => () =>
        h(
          UiImportDialog,
          { modelValue: open.value, "onUpdate:modelValue": (v: boolean) => (open.value = v), name: "t", title: "Import people", check, importer, maxErrors: max, onImported: imported },
          { help: () => h("p", { "data-testid": "help-text" }, "One person per line.") },
        ),
    }),
    { global: { plugins: [vuetify()] } },
  );
  return { open, imported };
}

describe("UiImportDialog", () => {
  it("checks a picked file without importing and keeps Import off until the check is clean", async () => {
    const importer = vi.fn(() => Promise.resolve());
    const check = vi.fn(() => Promise.resolve({ rows: 3, errors: [{ row: 2, message: "Bad email." }] }));
    mountDialog(check, importer);
    await flushPromises();
    expect(runButton().disabled).toBe(true);
    await pickFile();
    expect(check).toHaveBeenCalledTimes(1);
    expect(importer).not.toHaveBeenCalled();
    expect(runButton().disabled).toBe(true);
    expect(text("[data-testid=import-status]")).toBe("1 problem found. Nothing was imported.");
  });

  it("lists problems by row, capped with an and-N-more line, in a list", async () => {
    const errors = [1, 2, 3, 4].map((row) => ({ row, message: `Problem ${row}` }));
    mountDialog(() => Promise.resolve({ rows: 10, errors }), undefined, 2);
    await flushPromises();
    await pickFile();
    const items = [...document.querySelectorAll("[data-testid=import-errors] li")].map((li) => li.textContent?.replace(/\s+/g, " ").trim());
    expect(document.querySelector("[data-testid=import-errors]")?.tagName).toBe("UL");
    expect(items).toEqual(["Row 1: Problem 1", "Row 2: Problem 2", "and 2 more"]);
    expect(document.querySelector("[data-testid=import-status]")?.getAttribute("role")).toBe("status");
  });

  it("imports a clean file through the callback, closes and emits imported", async () => {
    const importer = vi.fn(() => Promise.resolve());
    const { open, imported } = mountDialog(() => Promise.resolve({ rows: 5, errors: [] }), importer);
    await flushPromises();
    await pickFile();
    expect(text("[data-testid=import-status]")).toContain("No problems found in 5 rows");
    expect(runButton().disabled).toBe(false);
    runButton().click();
    await flushPromises();
    expect(importer).toHaveBeenCalledTimes(1);
    expect(imported).toHaveBeenCalledTimes(1);
    expect(open.value).toBe(false);
  });

  it("shows a rejecting check in an alert and turns Import off", async () => {
    const check = vi
      .fn<(file: File) => Promise<ImportCheck>>()
      .mockResolvedValueOnce({ rows: 1, errors: [] })
      .mockRejectedValueOnce(new UserFacingError("The file could not be read."));
    mountDialog(check);
    await flushPromises();
    await pickFile();
    expect(runButton().disabled).toBe(false);
    await pickFile();
    expect(document.querySelector("[data-testid=import-failure]")?.getAttribute("role")).toBe("alert");
    expect(text("[data-testid=import-failure]")).toBe("The file could not be read.");
    expect(text("[data-testid=import-status]")).toBe("");
    expect(runButton().disabled).toBe(true);
  });

  it("shows a failing import in an alert and stays open", async () => {
    const { open } = mountDialog(
      () => Promise.resolve({ rows: 1, errors: [] }),
      () => Promise.reject(new UserFacingError("The server refused the file.")),
    );
    await flushPromises();
    await pickFile();
    runButton().click();
    await flushPromises();
    expect(document.querySelector("[data-testid=import-failure]")?.getAttribute("role")).toBe("alert");
    expect(text("[data-testid=import-failure]")).toBe("The server refused the file.");
    expect(open.value).toBe(true);
  });

  it("closes with Cancel and with Esc when nothing is running", async () => {
    const { open } = mountDialog(() => Promise.resolve({ rows: 1, errors: [] }));
    await flushPromises();
    document.querySelector<HTMLButtonElement>("[data-testid=import-cancel]")?.click();
    await flushPromises();
    expect(open.value).toBe(false);
    open.value = true;
    await flushPromises();
    // Vuetify marks a reopened dialog as the top one a timer tick later and ignores Esc until then, so retry.
    await vi.waitFor(() => {
      document.querySelector(".v-overlay--active .v-overlay__content")?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      expect(open.value).toBe(false);
    });
  });

  it("shows the format help slot above the field and passes axe", async () => {
    mountDialog(() => Promise.resolve({ rows: 2, errors: [{ row: 1, message: "Bad." }] }));
    await flushPromises();
    await pickFile();
    expect(text("[data-testid=help-text]")).toBe("One person per line.");
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });
});
