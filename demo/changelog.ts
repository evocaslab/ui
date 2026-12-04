// The changelog page's data: CHANGELOG.md read at build time (no runtime fetch) and parsed by the library's own
// `parseChangelog`; `inline` splits an entry's Markdown into text, code, bold and link pieces the page renders as
// elements, never as HTML. Dev-only: not in the package.
import { parseChangelog, type ChangelogVersion } from "@evocaslab/ui";

const raw = Object.values(
  import.meta.glob<string>("../CHANGELOG.md", { eager: true, query: "?raw", import: "default" }),
)[0] ?? "";

/** Every version in the file, Unreleased first, as the file orders them. */
export const versions: readonly ChangelogVersion[] = parseChangelog(raw);

/** The section id of a version: `unreleased` or the version itself (`0.63.0`), so `#/changelog#0.63.0` links it. */
export function versionId(version: ChangelogVersion): string {
  return version.unreleased ? "unreleased" : version.version;
}

export type Piece =
  | { kind: "text" | "code" | "strong"; text: string }
  | { kind: "link"; text: string; href: string };

// Code first, so `__TAURI_INTERNALS__` inside backticks stays code; then [text](https://…) links and __bold__ or **bold**.
const TOKEN = /`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(?:__|\*\*)([^_*]+?)(?:__|\*\*)/gu;

/** An entry's inline Markdown as pieces; anything else stays text. Only http(s) links become links. */
export function inline(text: string): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const match of text.matchAll(TOKEN)) {
    if (match.index > at) pieces.push({ kind: "text", text: text.slice(at, match.index) });
    const [whole, code, label, href, strong] = match;
    if (code !== undefined) pieces.push({ kind: "code", text: code });
    else if (label !== undefined && href !== undefined) pieces.push({ kind: "link", text: label, href });
    else pieces.push({ kind: "strong", text: strong ?? whole });
    at = match.index + whole.length;
  }
  if (at < text.length) pieces.push({ kind: "text", text: text.slice(at) });
  return pieces;
}
