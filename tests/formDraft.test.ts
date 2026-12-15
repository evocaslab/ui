import { describe, expect, it } from "vitest";
import { nextTick, ref } from "vue";

import { clearFormDrafts, useFormDraft } from "../src";
import type { DraftStorage } from "../src";

interface Draft {
  name: string;
}
const isDraft = (value: unknown): value is Draft => typeof value === "object" && value !== null && typeof (value as { name?: unknown }).name === "string";

function memoryStorage(): DraftStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}

describe("useFormDraft", () => {
  it("restores what was saved", () => {
    const storage = memoryStorage();
    const draft = useFormDraft("person", { validate: isDraft, storage });
    expect(draft.restore()).toBeUndefined();
    draft.save({ name: "Ada" });
    expect(useFormDraft("person", { validate: isDraft, storage }).restore()).toEqual({ name: "Ada" });
  });

  it("ignores and removes bad JSON and a wrong shape", () => {
    const storage = memoryStorage();
    const draft = useFormDraft("person", { validate: isDraft, storage });
    storage.setItem("ui.draft.v1.person", "{not json");
    expect(draft.restore()).toBeUndefined();
    expect(storage.data.size).toBe(0);
    storage.setItem("ui.draft.v1.person", JSON.stringify({ name: 7 }));
    expect(draft.restore()).toBeUndefined();
    expect(storage.data.size).toBe(0);
  });

  it("never throws when the storage refuses", () => {
    const refusing: DraftStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
      key: () => null,
      length: 0,
    };
    const draft = useFormDraft("person", { validate: isDraft, storage: refusing });
    expect(() => draft.save({ name: "Ada" })).not.toThrow();
    expect(draft.restore()).toBeUndefined();
    expect(() => draft.clear()).not.toThrow();
  });

  it("clears on demand and when the form closes", async () => {
    const storage = memoryStorage();
    const open = ref(true);
    const draft = useFormDraft("person", { validate: isDraft, storage, open });
    draft.save({ name: "Ada" });
    draft.clear();
    expect(draft.restore()).toBeUndefined();
    draft.save({ name: "Ada" });
    open.value = false;
    await nextTick();
    expect(draft.restore()).toBeUndefined();
  });
});

describe("clearFormDrafts", () => {
  it("drops every draft and nothing else (sign-out)", () => {
    const storage = memoryStorage();
    useFormDraft("a", { validate: isDraft, storage }).save({ name: "A" });
    useFormDraft("b", { validate: isDraft, storage }).save({ name: "B" });
    storage.setItem("theme", "dark");
    clearFormDrafts(storage);
    expect([...storage.data.keys()]).toEqual(["theme"]);
  });
});
