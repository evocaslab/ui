// The pictures of an app's Brandforge kit, found by the file names Brandforge writes, so `UiBrand` draws the mark
// without a `logo` slot.
import type { InjectionKey } from "vue";

/** URLs of a kit's pictures; a `*Dark` one is shown in the dark theme instead of its light twin. */
export interface UiBrandKit {
  mark?: string;
  markDark?: string;
  lockup?: string;
  lockupDark?: string;
}

/** Provide the app's kit once: `app.provide(uiBrandKitKey, brandKit(files))`. */
export const uiBrandKitKey: InjectionKey<UiBrandKit> = Symbol("uiBrandKit");

/**
 * The kit of `brand/generated/` from its files by path. With Vite:
 * `brandKit(import.meta.glob("../brand/generated/*.svg", { eager: true, query: "?url", import: "default" }))`.
 * The mark is `mark.svg`, else `favicon.svg`.
 */
export function brandKit(files: Readonly<Record<string, unknown>>): UiBrandKit {
  const byName = new Map(Object.entries(files).map(([path, url]) => [path.slice(Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\")) + 1), url]));
  const found = (...names: string[]): string | undefined => names.map((name) => byName.get(name)).find((url): url is string => typeof url === "string");
  const kit: UiBrandKit = {};
  const mark = found("mark.svg", "favicon.svg");
  const markDark = found("mark-dark.svg");
  const lockup = found("lockup.svg");
  const lockupDark = found("lockup-dark.svg");
  if (mark !== undefined) kit.mark = mark;
  if (markDark !== undefined) kit.markDark = markDark;
  if (lockup !== undefined) kit.lockup = lockup;
  if (lockupDark !== undefined) kit.lockupDark = lockupDark;
  return kit;
}
