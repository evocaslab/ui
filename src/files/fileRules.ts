/** Why a file was not taken. The component turns it into a sentence; an app can do the same from the code. */
export type FileRejectReason = "type" | "size" | "count" | "empty" | "duplicate";

export interface FileReject {
  file: File;
  reason: FileRejectReason;
  /** The limit that was hit: the largest size in bytes or the most files; absent for the other reasons. */
  limit?: number;
}

export interface FileRules {
  /** The `accept` attribute syntax: `.json`, `image/*`, `application/zip`, comma separated. Empty or absent = any file. */
  accept?: string | undefined;
  /** Largest size of one file in bytes. */
  maxSize?: number | undefined;
  /** Most files held at once, counting `existing`. */
  maxFiles?: number | undefined;
  /** Files already held. */
  existing?: readonly File[];
  /** Take several files in one go. `false` takes the first and rejects the rest as `count`. */
  multiple?: boolean;
  /** Take an empty (0 byte) file; off by default, because a dropped folder arrives as an empty "file". */
  allowEmpty?: boolean;
}

/**
 * Does `file` match an `accept` list? Same rules as the attribute: `.ext` (case-insensitive), `type/*` and `type/sub`.
 * The browser sets `file.type` from the extension, so it is a hint and not proof: the server decides from the bytes.
 */
export function matchesAccept(file: Pick<File, "name" | "type">, accept: string | undefined): boolean {
  const tokens = (accept ?? "").split(",").map((token) => token.trim().toLowerCase()).filter((token) => token !== "");
  if (tokens.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((token) => {
    if (token.startsWith(".")) return name.endsWith(token);
    if (token.endsWith("/*")) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

const same = (a: File, b: File): boolean => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** Sort a batch of picked, dropped or pasted files into the ones to take and the ones to refuse, each with its reason. */
export function checkFiles(files: readonly File[], rules: FileRules = {}): { accepted: File[]; rejected: FileReject[] } {
  const accepted: File[] = [];
  const rejected: FileReject[] = [];
  const held = [...(rules.existing ?? [])];
  const room = rules.multiple === false ? 1 : (rules.maxFiles ?? Number.POSITIVE_INFINITY);
  for (const file of files) {
    if (!matchesAccept(file, rules.accept)) rejected.push({ file, reason: "type" });
    else if (file.size === 0 && rules.allowEmpty !== true) rejected.push({ file, reason: "empty" });
    else if (rules.maxSize !== undefined && file.size > rules.maxSize) rejected.push({ file, reason: "size", limit: rules.maxSize });
    else if (held.some((other) => same(other, file))) rejected.push({ file, reason: "duplicate" });
    else if (held.length >= room) rejected.push({ file, reason: "count", limit: room });
    else {
      accepted.push(file);
      held.push(file);
    }
  }
  return { accepted, rejected };
}

/** `decimal`: 1 KB = 1000 B. `binary`: 1 KB = 1024 B, so a 20 MiB limit reads "20 MB". */
export type SizeUnits = "decimal" | "binary";

const UNITS = [["B", "byte"], ["KB", "kilobyte"], ["MB", "megabyte"], ["GB", "gigabyte"], ["TB", "terabyte"]] as const;

export function formatSize(bytes: number, sizeUnits: SizeUnits): string {
  const step = sizeUnits === "binary" ? 1024 : 1000;
  let value = bytes;
  let power = 0;
  while (value >= step && power < UNITS.length - 1) {
    value /= step;
    power += 1;
  }
  const [short, unit] = UNITS[power] ?? UNITS[0];
  const options = { maximumFractionDigits: value >= 100 ? 0 : 1, useGrouping: false };
  const lang = typeof document === "undefined" ? "" : document.documentElement.lang;
  if (lang !== "" && !/^en\b/iu.test(lang)) {
    try {
      return new Intl.NumberFormat(lang, { ...options, style: "unit", unit, unitDisplay: "short" }).format(value);
    } catch {
      // `lang` is not a language tag: write it the English way.
    }
  }
  return `${new Intl.NumberFormat("en", options).format(value)} ${short}`;
}

/**
 * `1536` → `1.5 KB`; decimal units, like the file dialogs of macOS and phones. The decimal sign and the unit follow the
 * page's language (`<html lang>`): `1,5 кБ` in Ukrainian.
 */
export function formatBytes(bytes: number): string {
  return formatSize(bytes, "decimal");
}

/** The files of a drag/drop or paste event (`DataTransfer`); real files only, never the text or links on it. */
export function filesOf(data: DataTransfer | null | undefined): File[] {
  if (!data) return [];
  const fromItems = [...data.items].filter((item) => item.kind === "file").map((item) => item.getAsFile()).filter((file): file is File => file !== null);
  return fromItems.length > 0 ? fromItems : [...data.files];
}

/** Does the drag carry files (and not just selected text or a link)? Only the types are readable during `dragover`. */
export function dragHasFiles(data: DataTransfer | null | undefined): boolean {
  return data !== null && data !== undefined && [...data.types].includes("Files");
}

/** A file the app is holding; `progress` is 0..1 while `state` is "uploading". */
export interface UiFileEntry {
  id: string | number;
  file: File;
  state?: "queued" | "uploading" | "done" | "error";
  progress?: number;
  error?: string;
}
