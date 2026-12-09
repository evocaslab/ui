import { readJson, writeJson } from "../lists/storage";
import { compareVersions } from "./version";

/** One changelog line: a short string, or text with a `kind` ("added", "fixed", "changed" ...) shown as a word. */
export type ChangelogItem = string | { text: string; kind?: string | undefined };

/** One released version and what changed in it. */
export interface ChangelogEntry {
  version: string;
  date?: string | undefined;
  items: readonly ChangelogItem[];
}

/**
 * The entries newer than `lastSeen` (`fresh`) and the rest (`older`), both newest first. When nothing was seen yet no
 * entry counts as new: a first visit has no "since".
 */
export function splitChangelog(
  entries: readonly ChangelogEntry[],
  lastSeen: string | undefined,
): { fresh: ChangelogEntry[]; older: ChangelogEntry[] } {
  const sorted = [...entries].sort((a, b) => compareVersions(b.version, a.version));
  if (lastSeen === undefined) return { fresh: [], older: sorted };
  return {
    fresh: sorted.filter((entry) => compareVersions(entry.version, lastSeen) > 0),
    older: sorted.filter((entry) => compareVersions(entry.version, lastSeen) <= 0),
  };
}

export function itemText(item: ChangelogItem): string {
  return typeof item === "string" ? item : item.text;
}

export function itemKind(item: ChangelogItem): string | undefined {
  return typeof item === "string" ? undefined : item.kind;
}

function seenKey(appId: string): string {
  return `ui-about-seen:${appId}`;
}

/** The version this browser last saw in the About panel of `appId`. */
export function readLastSeen(appId: string): string | undefined {
  const value = readJson(seenKey(appId));
  return typeof value === "string" ? value : undefined;
}

export function writeLastSeen(appId: string, version: string): void {
  writeJson(seenKey(appId), version);
}
