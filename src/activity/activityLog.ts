import { reactive } from "vue";

/** How serious an entry is. `success` counts as info in the log's filter. */
export type ActivityLevel = "info" | "success" | "warning" | "error";

/** One line of what the app did (connecting, fetching, retrying, an error). */
export interface ActivityEntry {
  /** Stable key; a push with the same id replaces the entry. */
  id: string;
  /** Epoch milliseconds. */
  time: number;
  level: ActivityLevel;
  /** A plain-language line for the user. */
  message: string;
  /** Technical text (an error code, a server reply), shown under a Details disclosure. */
  detail?: string;
  /** What the entry is about ("Login", "Transfer"), shown before the message. */
  source?: string;
  /** An error the user closed: it stays in the log but is no longer open. */
  dismissed?: boolean;
}

export type ActivityInput = Omit<ActivityEntry, "id" | "time" | "dismissed"> & { id?: string; time?: number };

export interface ActivityLog {
  /** Every entry, oldest first (reactive). */
  readonly entries: readonly ActivityEntry[];
  /** Errors not dismissed yet, oldest first (reactive getter). */
  readonly openErrors: readonly ActivityEntry[];
  /** Add an entry; one with an id already present replaces that entry in place and keeps its dismissed mark. */
  push: (input: ActivityInput) => ActivityEntry;
  dismiss: (id: string) => void;
  dismissAll: () => void;
  clear: () => void;
}

export interface ActivityLogOptions {
  /** Most entries kept; past it the oldest entry that is not an open error goes. Default 500. */
  max?: number;
}

const isOpenError = (entry: ActivityEntry): boolean => entry.level === "error" && entry.dismissed !== true;

/** Drop the oldest entries that are not open errors until at most `max` are left (open errors are never dropped). */
function evict(entries: ActivityEntry[], max: number): void {
  while (entries.length > max) {
    const index = entries.findIndex((entry) => !isOpenError(entry));
    if (index === -1) return;
    entries.splice(index, 1);
  }
}

/** Ids `activity-1`, `activity-2`, ... skipping any a caller already used. */
function idMaker(entries: readonly ActivityEntry[]): () => string {
  let next = 1;
  return () => {
    let id = `activity-${String(next)}`;
    while (entries.some((entry) => entry.id === id)) {
      next += 1;
      id = `activity-${String(next)}`;
    }
    next += 1;
    return id;
  };
}

/** A log of what the app is doing, independent of any component; `UiActivityLog` shows it, `UiStatusBar` sums it up. */
export function createActivityLog(options: ActivityLogOptions = {}): ActivityLog {
  const max = Math.max(1, options.max ?? 500);
  const entries = reactive<ActivityEntry[]>([]);
  const newId = idMaker(entries);

  function push(input: ActivityInput): ActivityEntry {
    const id = input.id ?? newId();
    const index = entries.findIndex((entry) => entry.id === id);
    const old = index === -1 ? undefined : entries[index];
    const entry: ActivityEntry = { ...input, id, time: input.time ?? Date.now() };
    if (old?.dismissed === true) entry.dismissed = true;
    if (index === -1) entries.push(entry);
    else entries.splice(index, 1, entry);
    evict(entries, max);
    return entries.find((item) => item.id === id) ?? entry;
  }

  function dismiss(id: string): void {
    const entry = entries.find((item) => item.id === id);
    if (entry !== undefined) entry.dismissed = true;
  }

  function dismissAll(): void {
    for (const entry of entries) if (entry.level === "error") entry.dismissed = true;
  }

  function clear(): void {
    entries.splice(0);
  }

  return {
    entries,
    get openErrors() {
      return entries.filter(isOpenError);
    },
    push,
    dismiss,
    dismissAll,
    clear,
  };
}

export interface ActivityTextOptions {
  /** BCP 47 tag for the date parts; the digits stay Latin so the text pastes cleanly. Default "en-CA". */
  locale?: string;
  /** IANA time zone; default the device's own. */
  timeZone?: string;
}

/** `2026-11-29 14:05:09` in the given zone. */
function stamp(time: number, options: ActivityTextOptions): string {
  const format = new Intl.DateTimeFormat(options.locale ?? "en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    numberingSystem: "latn",
    ...(options.timeZone === undefined ? {} : { timeZone: options.timeZone }),
  });
  const parts = Object.fromEntries(format.formatToParts(new Date(time)).map((part) => [part.type, part.value]));
  const part = (name: string): string => parts[name] ?? "00";
  return `${part("year")}-${part("month")}-${part("day")} ${part("hour")}:${part("minute")}:${part("second")}`;
}

/**
 * The entries as plain text for a bug report, one line each:
 * `2026-11-29 14:05:09 ERROR [Login] Could not sign in`, then the detail lines indented by two spaces.
 */
export function activityText(entries: readonly ActivityEntry[], options: ActivityTextOptions = {}): string {
  return entries
    .map((entry) => {
      const source = entry.source === undefined || entry.source === "" ? "" : `[${entry.source}] `;
      const head = `${stamp(entry.time, options)} ${entry.level.toUpperCase()} ${source}${entry.message}`;
      const detail = entry.detail === undefined || entry.detail === "" ? [] : entry.detail.split("\n").map((line) => `  ${line}`);
      return [head, ...detail].join("\n");
    })
    .join("\n");
}
