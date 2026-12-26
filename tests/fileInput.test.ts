import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";

import { UiFileInput, checkFiles, formatBytes, matchesAccept, uiShellConfigKey } from "../src";
import type { UiFileEntry } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const file = (name: string, size = 10, type = "", modified = 1): File => {
  const f = new File(["x".repeat(size)], name, { type, lastModified: modified });
  return f;
};

/** jsdom has no DataTransfer: a plain object with the parts the component reads. */
function transfer(files: File[], types: string[] = ["Files"]): DataTransfer {
  return {
    types,
    files,
    items: files.map((f) => ({ kind: "file", getAsFile: () => f })),
    dropEffect: "none",
  } as unknown as DataTransfer;
}

function fire(el: Element, type: string, dataTransfer: DataTransfer | null, key: "dataTransfer" | "clipboardData"): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, key, { value: dataTransfer });
  el.dispatchEvent(event);
  return event;
}

describe("UiFileInput focus", () => {
  const entries: UiFileEntry[] = ["a.txt", "b.txt"].map((name) => ({ id: name, file: file(name), state: "done" }));
  const focused = (): string => document.activeElement?.textContent?.trim() ?? "";

  it("goes to the next file's button after Remove, and to the chooser after the last one", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Files", multiple: true, items: entries } });
    w.element.querySelector<HTMLElement>(".ui-files__item button")?.focus();
    expect(focused()).toContain("a.txt");
    await w.setProps({ items: entries.slice(1) });
    await nextTick();
    expect(focused()).toContain("b.txt");
    await w.setProps({ items: [] });
    await nextTick();
    expect(document.activeElement).toBe(w.element.querySelector(".ui-files__zone button"));
  });

  it("stays in the row when Cancel gives way to another button", async () => {
    const [first] = entries;
    if (first === undefined) throw new Error("no entry");
    const w = mountAttached(UiFileInput, { props: { label: "Files", items: [{ ...first, state: "uploading" }] } });
    w.element.querySelector<HTMLElement>(".ui-files__item button")?.focus();
    await w.setProps({ items: [first] });
    await nextTick();
    expect(document.activeElement).toBe(w.element.querySelector(".ui-files__item button"));
  });
});

describe("UiFileInput directory", () => {
  it("picks a folder: webkitdirectory and several files", () => {
    const w = mountAttached(UiFileInput, { props: { label: "Folder", directory: true } });
    const input = w.find("input[type=file]");
    expect(input.attributes("webkitdirectory")).toBeDefined();
    expect((input.element as HTMLInputElement).multiple).toBe(true);
  });
});

describe("matchesAccept", () => {
  it("follows the attribute: extensions, type wildcards and exact types, case-insensitive", () => {
    expect(matchesAccept(file("a.JSON"), ".json")).toBe(true);
    expect(matchesAccept(file("a.txt"), ".json")).toBe(false);
    expect(matchesAccept(file("a.png", 1, "image/png"), "image/*")).toBe(true);
    expect(matchesAccept(file("a.zip", 1, "application/zip"), "image/*, application/zip")).toBe(true);
    expect(matchesAccept(file("a.md", 1, ""), "text/markdown")).toBe(false);
    expect(matchesAccept(file("anything"), undefined)).toBe(true);
    expect(matchesAccept(file("anything"), " ")).toBe(true);
  });
});

describe("checkFiles", () => {
  it("gives each refused file its reason and keeps the rest in order", () => {
    const { accepted, rejected } = checkFiles(
      [file("ok.json"), file("big.json", 100), file("a.png", 5, "image/png"), file("e.json", 0), file("ok.json")],
      { accept: ".json", maxSize: 50, multiple: true },
    );
    expect(accepted.map((f) => f.name)).toEqual(["ok.json"]);
    expect(rejected.map((r) => [r.file.name, r.reason])).toEqual([["big.json", "size"], ["a.png", "type"], ["e.json", "empty"], ["ok.json", "duplicate"]]);
    expect(rejected[0]?.limit).toBe(50);
  });

  it("counts the files already held and takes only the first in single mode", () => {
    expect(checkFiles([file("a"), file("b"), file("c")], { multiple: true, maxFiles: 2, existing: [file("z")] }).rejected.map((r) => r.file.name)).toEqual(["b", "c"]);
    const single = checkFiles([file("a"), file("b")], { multiple: false });
    expect(single.accepted.map((f) => f.name)).toEqual(["a"]);
    expect(single.rejected[0]).toMatchObject({ reason: "count", limit: 1 });
  });
});

describe("formatBytes", () => {
  it("uses decimal units with one decimal", () => {
    expect([0, 999, 1000, 1536, 25_000_000, 1_250_000_000].map(formatBytes)).toEqual(["0 B", "999 B", "1 KB", "1.5 KB", "25 MB", "1.3 GB"]);
  });
});

describe("UiFileInput", () => {
  it("picks files through a real button and the hidden input, then resets the input", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Photos", multiple: true, accept: "image/*" } });
    expect(w.find("button").text()).toBe("Choose files");
    const input = w.get("input[type=file]");
    expect(input.attributes("accept")).toBe("image/*");
    expect(input.attributes("multiple")).toBeDefined();
    const picked = file("a.png", 5, "image/png");
    Object.defineProperty(input.element, "files", { value: [picked], configurable: true });
    await input.trigger("change");
    expect(w.emitted("add")?.[0]).toEqual([[picked]]);
    expect(w.get("[role=status]").text()).toBe("Added a.png");
  });

  it("takes dropped files, refuses the rest with a sentence, and ignores drags that carry no files", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data", accept: ".json", maxSize: 20 } });
    const zone = w.get(".ui-files__zone").element;
    expect(fire(zone, "dragover", transfer([], ["text/plain"]), "dataTransfer").defaultPrevented).toBe(false);
    const over = fire(zone, "dragover", transfer([file("a.json")]), "dataTransfer");
    expect(over.defaultPrevented).toBe(true);
    fire(zone, "dragenter", transfer([file("a.json")]), "dataTransfer");
    await nextTick();
    expect(w.get(".ui-files__zone").classes()).toContain("ui-files__zone--over");
    expect(w.text()).toContain("Drop to add");
    fire(zone, "drop", transfer([file("a.json", 5), file("big.json", 99)]), "dataTransfer");
    await nextTick();
    expect(w.emitted("add")?.[0]).toEqual([[expect.objectContaining({ name: "a.json" })]]);
    expect(w.get("[role=alert]").text()).toContain("big.json: larger than 20 B");
    expect(w.get(".ui-files__zone").classes()).not.toContain("ui-files__zone--over");
  });

  it("takes pasted files and leaves pasted text alone", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Image", accept: "image/*" } });
    const btn = w.get("button").element;
    expect(fire(btn, "paste", transfer([]), "clipboardData").defaultPrevented).toBe(false);
    expect(w.emitted("add")).toBeUndefined();
    const pasted = file("image.png", 4, "image/png");
    expect(fire(btn, "paste", transfer([pasted]), "clipboardData").defaultPrevented).toBe(true);
    expect(w.emitted("add")?.[0]).toEqual([[pasted]]);
  });

  it("listens page-wide with paste-anywhere, except in text fields, and stops on unmount", async () => {
    const added: File[][] = [];
    const w = mountAttached(UiFileInput, { props: { label: "Image", pasteAnywhere: true, onAdd: (files: File[]) => added.push(files) } });
    const field = document.createElement("input");
    document.body.append(field);
    fire(field, "paste", transfer([file("a.png", 3, "image/png")]), "clipboardData");
    expect(added).toHaveLength(0);
    fire(document.body, "paste", transfer([file("b.png", 3, "image/png")]), "clipboardData");
    expect(added).toHaveLength(1);
    w.unmount();
    fire(document.body, "paste", transfer([file("c.png", 3, "image/png")]), "clipboardData");
    expect(added).toHaveLength(1);
  });

  it("is inert when disabled", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "X", disabled: true } });
    expect(w.get("button").attributes("disabled")).toBeDefined();
    const zone = w.get(".ui-files__zone").element;
    expect(fire(zone, "dragover", transfer([file("a")]), "dataTransfer").defaultPrevented).toBe(false);
    fire(zone, "drop", transfer([file("a")]), "dataTransfer");
    expect(w.emitted("add")).toBeUndefined();
  });

  it("busy and compact: the picker is off and the zone says so, one line, custom button text", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "X", busy: true, compact: true, buttonLabel: "Attach" } });
    expect(w.classes()).toContain("ui-files--compact");
    expect(w.get("button").text()).toBe("Attach");
    expect(w.get("button").attributes("disabled")).toBeDefined();
    expect(w.get("[role=group]").attributes("aria-busy")).toBe("true");
    fire(w.get(".ui-files__zone").element, "drop", transfer([file("a")]), "dataTransfer");
    expect(w.emitted("add")).toBeUndefined();
    const idle = mountAttached(UiFileInput, { props: { label: "X", busy: false } });
    expect(idle.get("button").attributes("disabled")).toBeUndefined();
    expect(idle.get("[role=group]").attributes("aria-busy")).toBeUndefined();
  });

  it("lists the items with progress, cancel, retry, remove and a preview slot", async () => {
    const items: UiFileEntry[] = [
      { id: 1, file: file("a.png", 2000), state: "uploading", progress: 0.4 },
      { id: 2, file: file("b.png"), state: "error", error: "Server said no" },
      { id: 3, file: file("c.png"), state: "done" },
    ];
    const w = mountAttached(UiFileInput, { props: { label: "Files", multiple: true, items }, slots: { preview: '<i class="pv" />' } });
    expect(w.findAll(".pv")).toHaveLength(3);
    expect(w.get("progress").attributes("value")).toBe("40");
    expect(w.get("progress").attributes("aria-label")).toBe("a.png: 40%");
    expect(w.text()).toContain("2 KB");
    const buttons = w.findAll(".ui-files__item button").map((b) => b.text());
    expect(buttons).toEqual(["Cancel a.png", "Retry b.png", "Remove b.png", "Remove c.png"]);
    await w.findAll(".ui-files__item button")[0]?.trigger("click");
    await w.findAll(".ui-files__item button")[1]?.trigger("click");
    await w.findAll(".ui-files__item button")[2]?.trigger("click");
    expect([w.emitted("cancel")?.[0], w.emitted("retry")?.[0], w.emitted("remove")?.[0]]).toEqual([[1], [2], [2]]);
    expect(w.get("[role=alert]").text()).toBe("Server said no");
    // a file already in the list is refused as a duplicate
    const input = w.get("input[type=file]");
    Object.defineProperty(input.element, "files", { value: [file("c.png")], configurable: true });
    await input.trigger("change");
    expect(w.get(".ui-files__rejects").text()).toContain("c.png: already added");
  });

  it("drop-anywhere: a file dropped on the page goes through the same checks", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data", accept: ".json", multiple: true, dropAnywhere: true } });
    const drop = fire(document.body, "drop", transfer([file("a.json", 5), file("b.png", 5, "image/png")]), "dataTransfer");
    await nextTick();
    expect(drop.defaultPrevented).toBe(true);
    expect(w.emitted("add")).toEqual([[[expect.objectContaining({ name: "a.json" })]]]);
    expect(w.emitted("reject")?.[0]?.[0]).toEqual([expect.objectContaining({ reason: "type" })]);
    expect(w.get("[role=alert]").text()).toContain("b.png");
  });

  it("drop-anywhere: a drop the zone took is not added twice", () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data", multiple: true, dropAnywhere: true } });
    fire(w.get(".ui-files__zone").element, "drop", transfer([file("a.json", 5)]), "dataTransfer");
    expect(w.emitted("add")).toHaveLength(1);
  });

  it("drop-anywhere: cancels dragover on the page only for file drags, and shows the drop state", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data", dropAnywhere: true } });
    expect(fire(document.body, "dragover", transfer([], ["text/plain"]), "dataTransfer").defaultPrevented).toBe(false);
    expect(fire(document.body, "drop", transfer([], ["text/plain"]), "dataTransfer").defaultPrevented).toBe(false);
    const data = transfer([file("a.json")]);
    expect(fire(document.body, "dragover", data, "dataTransfer").defaultPrevented).toBe(true);
    expect(data.dropEffect).toBe("copy");
    fire(document.body, "dragenter", transfer([file("a.json")]), "dataTransfer");
    await nextTick();
    expect(w.get(".ui-files__zone").classes()).toContain("ui-files__zone--over");
    expect(w.text()).toContain("Drop to add");
    expect(w.emitted("add")).toBeUndefined();
  });

  it("drop-anywhere: emits dragging true on enter and false on leaving the window, a drop or dragend", () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data", dropAnywhere: true } });
    const zone = w.get(".ui-files__zone").element;
    const files = () => transfer([file("a.json")]);
    fire(document.body, "dragenter", files(), "dataTransfer");
    fire(zone, "dragenter", files(), "dataTransfer");
    fire(document.body, "dragleave", files(), "dataTransfer");
    expect(w.emitted("dragging")).toEqual([[true]]);
    fire(document.body, "dragleave", files(), "dataTransfer");
    expect(w.emitted("dragging")).toEqual([[true], [false]]);
    fire(document.body, "dragenter", files(), "dataTransfer");
    fire(document.body, "drop", files(), "dataTransfer");
    expect(w.emitted("dragging")).toEqual([[true], [false], [true], [false]]);
    fire(document.body, "dragenter", files(), "dataTransfer");
    fire(document.body, "dragend", null, "dataTransfer");
    expect(w.emitted("dragging")).toEqual([[true], [false], [true], [false], [true], [false]]);
    fire(document.body, "dragenter", transfer([], ["text/plain"]), "dataTransfer");
    expect(w.emitted("dragging")).toHaveLength(6);
  });

  it("without drop-anywhere, dragging follows the zone and the page is left alone", () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data" } });
    const zone = w.get(".ui-files__zone").element;
    expect(fire(document.body, "dragover", transfer([file("a.json")]), "dataTransfer").defaultPrevented).toBe(false);
    fire(document.body, "drop", transfer([file("a.json")]), "dataTransfer");
    expect(w.emitted("add")).toBeUndefined();
    fire(zone, "dragenter", transfer([file("a.json")]), "dataTransfer");
    fire(zone, "dragleave", transfer([file("a.json")]), "dataTransfer");
    expect(w.emitted("dragging")).toEqual([[true], [false]]);
  });

  it("drop-anywhere: removes its document listeners on unmount", () => {
    const added: File[][] = [];
    const w = mountAttached(UiFileInput, { props: { label: "Data", dropAnywhere: true, onAdd: (files: File[]) => added.push(files) } });
    w.unmount();
    expect(fire(document.body, "dragover", transfer([file("a.json")]), "dataTransfer").defaultPrevented).toBe(false);
    expect(fire(document.body, "drop", transfer([file("a.json")]), "dataTransfer").defaultPrevented).toBe(false);
    expect(added).toHaveLength(0);
  });

  it("drop-anywhere while disabled or busy: the page is never replaced, nothing is taken", () => {
    for (const props of [{ disabled: true }, { busy: true }]) {
      const w = mountAttached(UiFileInput, { props: { label: "Data", dropAnywhere: true, ...props } });
      const data = transfer([file("a.json")]);
      expect(fire(document.body, "dragover", data, "dataTransfer").defaultPrevented).toBe(true);
      expect(data.dropEffect).toBe("none");
      fire(document.body, "dragenter", transfer([file("a.json")]), "dataTransfer");
      expect(fire(document.body, "drop", transfer([file("a.json")]), "dataTransfer").defaultPrevented).toBe(true);
      expect(w.emitted("add")).toBeUndefined();
      expect(w.emitted("dragging")).toBeUndefined();
      w.unmount();
    }
  });

  it("drop-anywhere: passes axe while a file drag is over the page", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Data", dropAnywhere: true } });
    fire(document.body, "dragenter", transfer([file("a.json")]), "dataTransfer");
    await nextTick();
    const result = await axe.run(w.element, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });

  it("takes its words from the shell config", () => {
    const w = mountAttached(UiFileInput, {
      props: { label: "Фото", maxSize: 5_000_000 },
      global: { provide: { [uiShellConfigKey as symbol]: { text: { fileChoose: "Обрати файл", fileLimitSize: "До {n} кожен" } } } },
    });
    expect(w.get("button").text()).toBe("Обрати файл");
    expect(w.text()).toContain("До 5 MB кожен");
  });

  it("shows a binary limit as 20 MB in the hint, the refusal and the list", async () => {
    const limit = 20 * 1024 * 1024;
    const held = new File([new Uint8Array(1536)], "a.bin");
    const w = mountAttached(UiFileInput, { props: { label: "Data", maxSize: limit, sizeUnits: "binary", items: [{ id: 1, file: held }] } });
    expect(w.get("p.ui-files__hint").text()).toBe("Up to 20 MB each");
    expect(w.get(".ui-files__size").text()).toBe("1.5 KB");
    const big = file("big.bin");
    Object.defineProperty(big, "size", { value: limit + 1 });
    fire(w.get(".ui-files__zone").element, "drop", transfer([big]), "dataTransfer");
    await nextTick();
    expect(w.get("[role=alert]").text()).toContain("big.bin: larger than 20 MB");
  });

  it("takes its own wording for the size limit, or hides it", async () => {
    const props = { label: "Data", maxSize: 20 * 1024 * 1024, sizeUnits: "binary", multiple: true, maxFiles: 3 } as const;
    const worded = mountAttached(UiFileInput, { props: { ...props, sizeLimitText: "{n} per archive" } });
    expect(worded.get("p.ui-files__hint").text()).toBe("20 MB per archive, at most 3 files");
    const counted = mountAttached(UiFileInput, { props: { ...props, sizeLimitText: "" } });
    expect(counted.get("p.ui-files__hint").text()).toBe("at most 3 files");
    const hidden = mountAttached(UiFileInput, { props: { label: "Data", maxSize: 20, sizeLimitText: "" } });
    expect(hidden.find("p.ui-files__hint").exists()).toBe(false);
    expect(hidden.get("[role=group]").attributes("aria-describedby")).toBeUndefined();
  });

  it("has a name, a described zone, 44 px targets and passes axe", async () => {
    const w = mountAttached(UiFileInput, { props: { label: "Photos", hint: "PNG or JPEG", maxSize: 1000, items: [{ id: 1, file: file("a.png"), state: "done" }] } });
    const zone = w.get("[role=group]");
    expect(zone.attributes("aria-labelledby")).toBe(w.get(".ui-files__label").attributes("id"));
    expect(w.get(`#${zone.attributes("aria-describedby")}`).text()).toBe("PNG or JPEG · Up to 1 KB each");
    expect(w.get("input[type=file]").attributes("aria-hidden")).toBe("true");
    expect(w.get("input[type=file]").attributes("tabindex")).toBe("-1");
    const css = readFileSync(resolve(process.cwd(), "src/files/fileInput.css"), "utf8");
    expect(css).toMatch(/\.ui-files__item \.ui-btn[^}]*min-height: 44px/);
    const result = await axe.run(w.element, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
