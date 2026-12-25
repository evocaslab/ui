/**
 * One way to call the app's backend from a page that runs either inside a desktop shell (Tauri) or in a plain
 * browser / dev server: `call("list_items", { folder })` uses the shell's `invoke` when there is one, else an HTTP POST
 * to `<baseUrl>/<command>` with the args as JSON. Every failure is a `BackendError` with a `kind`.
 */

/** The shell's command bridge: `invoke` from `@tauri-apps/api/core`, or the same function on `window`. */
export type BackendInvoke = (command: string, args?: BackendArgs) => Promise<unknown>;

/** Named args (sent as JSON), or raw bytes (sent as they are: an `ArrayBuffer` body to `invoke`, an octet-stream POST). */
export type BackendArgs = Record<string, unknown> | ArrayBuffer | Uint8Array<ArrayBuffer>;

/**
 * Why a call failed: `command` = the backend command returned an error (its value is `detail`); `http` = the server
 * answered with a non-2xx status (`status`, body as `detail`); `network` = no answer at all; `decode` = a 2xx answer
 * that is not JSON.
 */
export type BackendErrorKind = "command" | "http" | "network" | "decode";

export class BackendError extends Error {
  override readonly name = "BackendError";
  readonly kind: BackendErrorKind;
  readonly command: string;
  /** The HTTP status, for `kind: "http"`. */
  readonly status: number | undefined;
  /** What the backend sent with the error: the command's error value, or the HTTP body (parsed JSON, else text). */
  readonly detail: unknown;

  constructor(kind: BackendErrorKind, command: string, init: { message?: string; status?: number; detail?: unknown; cause?: unknown } = {}) {
    super(init.message ?? messageOf(kind, command, init), init.cause === undefined ? undefined : { cause: init.cause });
    this.kind = kind;
    this.command = command;
    this.status = init.status;
    this.detail = init.detail;
  }
}

function messageOf(kind: BackendErrorKind, command: string, { detail, status }: { detail?: unknown; status?: number }): string {
  if (typeof detail === "string" && detail !== "") return detail;
  if (typeof detail === "object" && detail !== null) {
    if ("message" in detail && typeof detail.message === "string") return detail.message;
    if ("error" in detail && typeof detail.error === "string") return detail.error;
  }
  if (kind === "http") return `${command}: HTTP ${String(status)}`;
  return `${command}: ${kind} error`;
}

/** Commands an app knows, by name: the args each takes and the result it returns. */
export type BackendCommands = Record<string, { args?: BackendArgs; result: unknown }>;

export interface BackendCallOptions {
  /** Where the HTTP path posts to; the command name is appended (`/api` + `list_items`). Default `/api`. */
  baseUrl?: string;
  /** The shell bridge. Default: Tauri 2's `window.__TAURI_INTERNALS__.invoke` when the page runs in the shell. */
  invoke?: BackendInvoke | null;
  /** Default `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Extra headers of the HTTP path (a CSRF token). */
  headers?: Record<string, string>;
}

interface TauriInternals {
  invoke?: unknown;
}

/** The Tauri 2 bridge when the page runs inside the shell, else `undefined`. */
export function shellInvoke(): BackendInvoke | undefined {
  const internals = (globalThis as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__;
  const invoke = internals?.invoke;
  if (typeof invoke !== "function") return undefined;
  return async (command, args) => {
    const result: unknown = await Reflect.apply(invoke, internals, [command, args ?? {}]);
    return result;
  };
}

/** Does the page run inside the desktop shell? */
export function inDesktopShell(): boolean {
  return shellInvoke() !== undefined;
}

function isBytes(args: BackendArgs | undefined): args is ArrayBuffer | Uint8Array<ArrayBuffer> {
  return args instanceof ArrayBuffer || args instanceof Uint8Array;
}

async function readBody(response: Response): Promise<{ text: string; json: unknown; parsed: boolean }> {
  const text = await response.text();
  if (text === "") return { text, json: undefined, parsed: true };
  try {
    return { text, json: JSON.parse(text) as unknown, parsed: true };
  } catch {
    return { text, json: undefined, parsed: false };
  }
}

/** Not `/\/+$/`: ReDoS. */
function withoutTrailingSlashes(url: string): string {
  let end = url.length;
  while (url[end - 1] === "/") end -= 1;
  return url.slice(0, end);
}

/**
 * Make the app's `call`. With a `Commands` map the command names, args and results are typed:
 * `createBackendCall<{ list_items: { args: { folder: string }; result: Item[] } }>()`.
 */
export function createBackendCall<Commands extends BackendCommands = BackendCommands>(options: BackendCallOptions = {}) {
  const base = withoutTrailingSlashes(options.baseUrl ?? "/api");

  return async function call<K extends keyof Commands & string>(command: K, args?: Commands[K]["args"]): Promise<Commands[K]["result"]> {
    const invoke = options.invoke === null ? undefined : (options.invoke ?? shellInvoke());
    if (invoke !== undefined) {
      try {
        return (await invoke(command, args)) as Commands[K]["result"];
      } catch (error) {
        throw new BackendError("command", command, { detail: error instanceof Error ? error.message : error, cause: error });
      }
    }
    const fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
    let response: Response;
    try {
      const bytes = isBytes(args);
      response = await fetcher(`${base}/${encodeURIComponent(command)}`, {
        method: "POST",
        headers: { "Content-Type": bytes ? "application/octet-stream" : "application/json", Accept: "application/json", ...options.headers },
        body: bytes ? args : JSON.stringify(args ?? {}),
      });
    } catch (error) {
      throw new BackendError("network", command, { cause: error });
    }
    // The connection can still drop, or the call be aborted, while the body arrives.
    const body = await readBody(response).catch((error: unknown) => {
      throw new BackendError(response.ok ? "network" : "http", command, { status: response.status, cause: error });
    });
    if (!response.ok) throw new BackendError("http", command, { status: response.status, detail: body.parsed ? body.json : body.text });
    if (!body.parsed) throw new BackendError("decode", command, { detail: body.text });
    return body.json as Commands[K]["result"];
  };
}
