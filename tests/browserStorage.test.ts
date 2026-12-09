import { browserStorage, readChoice, writeChoice } from "../src";

function memoryStorage(): Pick<Storage, "getItem" | "setItem"> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) };
}

describe("choices", () => {
  it("round-trips with the prefix", () => {
    const storage = memoryStorage();
    writeChoice("density", "compact", { prefix: "app.", storage });
    expect(storage.data.get("app.density")).toBe("compact");
    expect(readChoice("density", ["comfortable", "compact"], { fallback: "comfortable", prefix: "app.", storage })).toBe("compact");
  });

  it("gives the fallback for missing and unknown values", () => {
    const storage = memoryStorage();
    expect(readChoice("size", [10, 20], { fallback: 10, storage })).toBe(10);
    storage.data.set("size", "30");
    expect(readChoice("size", [10, 20], { fallback: 10, storage })).toBe(10);
  });

  it("returns numbers as the allowed type", () => {
    const storage = memoryStorage();
    writeChoice("size", 20, { storage });
    expect(readChoice("size", [10, 20], { fallback: 10, storage })).toBe(20);
  });

  it("survives storage that throws", () => {
    const broken = {
      getItem: () => { throw new Error("denied"); },
      setItem: () => { throw new Error("quota"); },
    };
    expect(readChoice("a", ["x", "y"], { fallback: "x", storage: broken })).toBe("x");
    expect(() => { writeChoice("a", "y", { storage: broken }); }).not.toThrow();
  });
});

describe("browserStorage", () => {
  it("uses localStorage when allowed", () => {
    expect(browserStorage()).toBe(window.localStorage);
  });

  it("falls back to memory when localStorage access throws", () => {
    const spy = vi.spyOn(window, "localStorage", "get").mockImplementation(() => { throw new Error("denied"); });
    try {
      const storage = browserStorage();
      expect(storage.getItem("k")).toBeNull();
      storage.setItem("k", "v");
      expect(storage.getItem("k")).toBe("v");
    } finally {
      spy.mockRestore();
    }
  });
});
