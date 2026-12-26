// Desktop-app building blocks: createBackendCall (shell and HTTP paths), useFileDrop (browser drop, picker, shell
// paths), usePersistedRef (blocked storage, bad stored values) and the typed translator with its locale parity check.
import { effectScope, ref } from "vue";

import { BackendError, checkPaths, createBackendCall, createTranslator, inDesktopShell, localeParityProblems, pathMatchesAccept, useFileDrop, usePersistedRef, type FileDrop, type ShellDragEvent } from "../src";
import { expectLocaleParity } from "../src/testing";

function jsonResponse(status: number, body: string): Response {
  return new Response(body === "" ? null : body, { status, headers: { "Content-Type": "application/json" } });
}

describe("createBackendCall", () => {
  afterEach(() => {
    Reflect.deleteProperty(globalThis, "__TAURI_INTERNALS__");
  });

  it("uses the Tauri bridge inside the shell", async () => {
    const invoke = vi.fn(async (command: string, args: unknown) => Promise.resolve({ command, args }));
    Object.defineProperty(globalThis, "__TAURI_INTERNALS__", { value: { invoke }, configurable: true });
    const fetch = vi.fn<typeof globalThis.fetch>();
    const call = createBackendCall<{ greet: { args: { name: string }; result: { command: string } } }>({ fetch });
    expect(inDesktopShell()).toBe(true);
    await expect(call("greet", { name: "a" })).resolves.toEqual({ command: "greet", args: { name: "a" } });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("turns a command error into a BackendError of kind command", async () => {
    const invoke = vi.fn(async () => Promise.reject(new Error("folder not found")));
    const call = createBackendCall({ invoke });
    const error: unknown = await call("open").catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BackendError);
    expect(error).toMatchObject({ kind: "command", command: "open", detail: "folder not found", message: "folder not found" });
  });

  it("posts JSON in a browser and returns the parsed body", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Promise.resolve(jsonResponse(200, '{"ok":true}')));
    const call = createBackendCall({ fetch, baseUrl: "/backend/", headers: { "X-Token": "t" } });
    expect(inDesktopShell()).toBe(false);
    await expect(call("save", { id: 1 })).resolves.toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe("/backend/save");
    expect(init).toMatchObject({ method: "POST", body: '{"id":1}', headers: { "X-Token": "t", "Content-Type": "application/json" } });
  });

  it("drops a long run of trailing slashes from the base URL without stalling", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Promise.resolve(jsonResponse(200, "1")));
    await createBackendCall({ fetch, baseUrl: `/api${"/".repeat(100_000)}` })("a");
    // A run that does not end the string is what made the old pattern quadratic.
    await createBackendCall({ fetch, baseUrl: `${"/".repeat(100_000)}api` })("b");
    expect(fetch.mock.calls[0]?.[0]).toBe("/api/a");
    expect(fetch.mock.calls[1]?.[0]).toBe(`${"/".repeat(100_000)}api/b`);
  });

  it("sends raw bytes as they are on both paths", async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const invoke = vi.fn(async () => Promise.resolve(3));
    await expect(createBackendCall({ invoke })("read", bytes)).resolves.toBe(3);
    expect(invoke).toHaveBeenCalledWith("read", bytes);
    const fetch = vi.fn<typeof globalThis.fetch>(async () => Promise.resolve(jsonResponse(200, "3")));
    await createBackendCall({ fetch })("read", bytes);
    expect(fetch.mock.calls[0]?.[1]).toMatchObject({ body: bytes, headers: { "Content-Type": "application/octet-stream" } });
  });

  it("reads the message from an error field too", async () => {
    const call = createBackendCall({ fetch: async () => Promise.resolve(jsonResponse(400, '{"error":"no rows"}')) });
    await expect(call("sum")).rejects.toMatchObject({ kind: "http", message: "no rows" });
  });

  it("gives undefined for an empty 2xx body", async () => {
    const call = createBackendCall({ fetch: async () => Promise.resolve(jsonResponse(204, "")) });
    await expect(call("ping")).resolves.toBeUndefined();
  });

  it("types http, network and decode failures", async () => {
    const http = createBackendCall({ fetch: async () => Promise.resolve(jsonResponse(422, '{"message":"bad name"}')) });
    await expect(http("save")).rejects.toMatchObject({ kind: "http", status: 422, detail: { message: "bad name" }, message: "bad name" });
    const plain = createBackendCall({ fetch: async () => Promise.resolve(new Response("oops", { status: 500 })) });
    await expect(plain("save")).rejects.toMatchObject({ kind: "http", status: 500, detail: "oops" });
    const network = createBackendCall({ fetch: async () => Promise.reject(new TypeError("Failed to fetch")) });
    await expect(network("save")).rejects.toMatchObject({ kind: "network", message: "save: network error" });
    const decode = createBackendCall({ fetch: async () => Promise.resolve(new Response("<html>", { status: 200 })) });
    await expect(decode("save")).rejects.toMatchObject({ kind: "decode", detail: "<html>" });
  });

  it("types a body that fails to arrive", async () => {
    const broken = (status: number): Response => {
      const response = new Response("{}", { status });
      vi.spyOn(response, "text").mockRejectedValue(new TypeError("terminated"));
      return response;
    };
    const cut = createBackendCall({ fetch: async () => Promise.resolve(broken(200)) });
    await expect(cut("save")).rejects.toMatchObject({ name: "BackendError", kind: "network" });
    const refused = createBackendCall({ fetch: async () => Promise.resolve(broken(500)) });
    await expect(refused("save")).rejects.toMatchObject({ name: "BackendError", kind: "http", status: 500 });
  });

  it("skips the shell when invoke is null", async () => {
    const invoke = vi.fn();
    Object.defineProperty(globalThis, "__TAURI_INTERNALS__", { value: { invoke }, configurable: true });
    const call = createBackendCall({ invoke: null, fetch: async () => Promise.resolve(jsonResponse(200, "1")) });
    await expect(call("n")).resolves.toBe(1);
    expect(invoke).not.toHaveBeenCalled();
  });
});

async function flush(): Promise<void> {
  await new Promise((done) => { setTimeout(done, 0); });
}

function fileOf(name: string, size = 3, type = ""): File {
  return new File(["x".repeat(size)], name, { type });
}

function dragEvent(type: string, files: File[]): Event {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const data = { types: ["Files"], items: files.map((file) => ({ kind: "file", getAsFile: () => file })), files, dropEffect: "none" };
  Object.defineProperty(event, "dataTransfer", { value: data });
  return event;
}

describe("useFileDrop", () => {
  it("takes a browser drop on the target, checked by the rules", () => {
    const target = document.createElement("div");
    const drops: FileDrop[] = [];
    const scope = effectScope();
    const state = scope.run(() => useFileDrop({ target, accept: ".txt", onDrop: (drop) => drops.push(drop) }));
    target.dispatchEvent(dragEvent("dragenter", []));
    expect(state?.dragging.value).toBe(true);
    const over = dragEvent("dragover", []);
    target.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    const good = fileOf("a.txt");
    const drop = dragEvent("drop", [good, fileOf("b.png")]);
    target.dispatchEvent(drop);
    expect(drop.defaultPrevented).toBe(true);
    expect(state?.dragging.value).toBe(false);
    expect(drops).toHaveLength(1);
    expect(drops[0]?.files).toEqual([good]);
    expect(drops[0]?.rejected.map((reject) => reject.reason)).toEqual(["type"]);
    scope.stop();
    target.dispatchEvent(dragEvent("drop", [good]));
    expect(drops).toHaveLength(1);
  });

  it("ignores drags without files and counts nested enter/leave", () => {
    const target = document.createElement("div");
    const scope = effectScope();
    const state = scope.run(() => useFileDrop({ target, onDrop: vi.fn() }));
    const text = new Event("dragenter");
    Object.defineProperty(text, "dataTransfer", { value: { types: ["text/plain"], items: [], files: [] } });
    target.dispatchEvent(text);
    expect(state?.dragging.value).toBe(false);
    target.dispatchEvent(dragEvent("dragenter", []));
    target.dispatchEvent(dragEvent("dragenter", []));
    target.dispatchEvent(dragEvent("dragleave", []));
    expect(state?.dragging.value).toBe(true);
    target.dispatchEvent(dragEvent("dragleave", []));
    expect(state?.dragging.value).toBe(false);
    scope.stop();
  });

  it("checks picked files the same way", () => {
    const onDrop = vi.fn<(drop: FileDrop) => void>();
    const scope = effectScope();
    const state = scope.run(() => useFileDrop({ target: null, multiple: false, onDrop }));
    state?.take([fileOf("a.txt"), fileOf("b.txt")]);
    expect(onDrop.mock.calls[0]?.[0].files.map((file) => file.name)).toEqual(["a.txt"]);
    expect(onDrop.mock.calls[0]?.[0].rejected[0]?.reason).toBe("count");
    state?.take(null);
    expect(onDrop).toHaveBeenCalledTimes(1);
    scope.stop();
  });

  it("takes shell paths and unsubscribes on stop", async () => {
    let handler: ((event: ShellDragEvent) => void) | undefined;
    const unlisten = vi.fn();
    const onDrop = vi.fn<(drop: FileDrop) => void>();
    const scope = effectScope();
    const state = scope.run(() =>
      useFileDrop({ target: null, accept: ".csv", onDrop, shell: async (listen) => { handler = listen; return Promise.resolve(unlisten); } }),
    );
    handler?.({ type: "enter", paths: ["/a/b.csv"] });
    expect(state?.dragging.value).toBe(true);
    handler?.({ type: "drop", paths: ["/a/b.csv", "C:\\x\\y.exe"] });
    expect(state?.dragging.value).toBe(false);
    expect(onDrop).toHaveBeenCalledWith({ files: [], paths: ["/a/b.csv"], rejected: [], rejectedPaths: [{ path: "C:\\x\\y.exe", reason: "type" }] });
    await flush();
    scope.stop();
    expect(unlisten).toHaveBeenCalledOnce();
  });

  it("unsubscribes a shell listener that arrives after stop", async () => {
    const unlisten = vi.fn();
    let resolve: ((value: () => void) => void) | undefined;
    const state = useFileDrop({ target: null, onDrop: vi.fn(), shell: async () => new Promise((done) => { resolve = done; }) });
    state.stop();
    resolve?.(unlisten);
    await flush();
    expect(unlisten).toHaveBeenCalledOnce();
  });

  it("checks paths by extension only", () => {
    expect(pathMatchesAccept("/a/B.TXT", ".txt")).toBe(true);
    expect(pathMatchesAccept("/a/b.png", ".txt")).toBe(false);
    expect(pathMatchesAccept("/a/b.png", ".txt,image/*")).toBe(true);
    expect(pathMatchesAccept("/a/b", undefined)).toBe(true);
    expect(checkPaths(["/a", "/b", "/a", "/c"], { maxFiles: 2 })).toEqual({ accepted: ["/a", "/b"], rejected: [{ path: "/c", reason: "count", limit: 2 }] });
  });
});

function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value), removeItem: (key) => void data.delete(key) };
}

describe("usePersistedRef", () => {
  it("reads, writes deep changes and uses the prefix", () => {
    const storage = memoryStorage();
    storage.data.set("app.cols", '["a"]');
    const cols = usePersistedRef<string[]>("cols", [], { prefix: "app.", storage });
    expect(cols.value).toEqual(["a"]);
    cols.value.push("b");
    expect(storage.data.get("app.cols")).toBe('["a","b"]');
  });

  it("drops a stored value that fails validate or is not JSON", () => {
    const storage = memoryStorage();
    storage.data.set("size", '"huge"');
    const size = usePersistedRef<"s" | "m">("size", "m", { storage, validate: (value): value is "s" | "m" => value === "s" || value === "m" });
    expect(size.value).toBe("m");
    expect(storage.data.has("size")).toBe(false);
    storage.data.set("n", "{broken");
    expect(usePersistedRef("n", 5, { storage }).value).toBe(5);
    expect(storage.data.has("n")).toBe(false);
  });

  it("checks the shape of the fallback by default", () => {
    const storage = memoryStorage();
    storage.data.set("list", '{"a":1}');
    storage.data.set("count", '"7"');
    expect(usePersistedRef<number[]>("list", [], { storage }).value).toEqual([]);
    expect(usePersistedRef("count", 0, { storage }).value).toBe(0);
  });

  it("keeps working in memory when storage is blocked", () => {
    const blocked = {
      getItem: (): string | null => { throw new DOMException("denied", "SecurityError"); },
      setItem: (): void => { throw new DOMException("quota", "QuotaExceededError"); },
    };
    const value = usePersistedRef("k", "x", { storage: blocked });
    expect(value.value).toBe("x");
    expect(() => { value.value = "y"; }).not.toThrow();
    expect(value.value).toBe("y");
  });

  it("falls back to memory when localStorage itself is refused", () => {
    const spy = vi.spyOn(window, "localStorage", "get").mockImplementation(() => { throw new DOMException("denied", "SecurityError"); });
    try {
      const value = usePersistedRef("blocked", 1);
      value.value = 2;
      expect(value.value).toBe(2);
    } finally {
      spy.mockRestore();
    }
  });
});

describe("createTranslator", () => {
  const en = { hello: "Hello, {name}", files: "Files" } as const;
  const uk = { hello: "Привіт, {name}" };

  it("is typed by the default keys, fills params and falls back per key", () => {
    const locale = ref("uk-UA");
    const t = createTranslator({ defaults: en, locales: { uk }, locale });
    expect(t("hello", { name: "Ann" })).toBe("Привіт, Ann");
    expect(t("files")).toBe("Files");
    locale.value = "en";
    expect(t("hello", { name: "Ann" })).toBe("Hello, Ann");
    expect(t("hello")).toBe("Hello, {name}");
    // @ts-expect-error: only keys of the default locale are allowed; at run time an unknown key shows itself.
    expect(t("nope")).toBe("nope");
  });
});

describe("locale parity", () => {
  it("lists missing, extra and placeholder differences", () => {
    expect(localeParityProblems({ a: "A {n}", b: "B" }, { uk: { a: "А {count}", c: "C" } })).toEqual([
      "uk: a has placeholders {count}, default has {n}",
      "uk: missing b",
      "uk: extra c",
    ]);
    expect(localeParityProblems({ a: "{x} {y}" }, { uk: { a: "{y} {x}" } })).toEqual([]);
  });

  it("expectLocaleParity throws with every problem", () => {
    expect(() => { expectLocaleParity({ a: "A" }, { uk: { a: "А" } }); }).not.toThrow();
    expect(() => { expectLocaleParity({ a: "A", b: "B" }, { uk: { a: "А" } }); }).toThrow("uk: missing b");
  });
});
