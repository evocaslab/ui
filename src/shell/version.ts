import { computed, getCurrentScope, onScopeDispose, ref, toValue, type ComputedRef, type MaybeRefOrGetter, type Ref } from "vue";

import { readJson, writeJson, type KeyValueStorage } from "../lists/storage";

/** A version as the page, the server or the API reports it. */
export interface VersionDetail {
  version: string;
  build?: string | undefined;
  date?: string | undefined;
}

/** True when the page was built from other code than the server runs (version or build differ). */
export function versionsDiffer(a: VersionDetail, b: VersionDetail): boolean {
  return a.version !== b.version || (a.build !== undefined && b.build !== undefined && a.build !== b.build);
}

/** SemVer order of the numeric core (`1.2.10 > 1.2.9`); a leading `v` and a pre-release suffix are ignored. */
export function compareVersions(a: string, b: string): number {
  const core = (version: string): number[] =>
    (version.replace(/^v/i, "").split(/[-+]/)[0] ?? "").split(".").map((part) => Number.parseInt(part, 10) || 0);
  const left = core(a);
  const right = core(b);
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return Math.sign(difference);
  }
  return 0;
}

/** What the server reports as its build: at least `version`; the rest (commit, build time, dirty ...) is yours. */
export interface BuildPayload {
  version: string;
}

/** Ask the server for its version (a string) or its whole build (an object with `version`); no HTTP in the library. */
export type UpdateCheckSource<B extends BuildPayload> =
  | {
      /** The current version only; `undefined` means "could not tell". */
      fetchVersion: () => Promise<string | undefined>;
      fetchBuild?: never;
    }
  | {
      /** The whole build, kept in `build` for a notice or an About dialog; `undefined` means "could not tell". */
      fetchBuild: () => Promise<B | undefined>;
      fetchVersion?: never;
    };

export type UpdateCheckOptions<B extends BuildPayload = BuildPayload> = UpdateCheckSource<B> & {
  /** The version this page was built as. */
  current: MaybeRefOrGetter<string>;
  /** Poll every this many ms; 0 turns polling off. Default 5 minutes. */
  intervalMs?: number;
  /** Also check when the tab regains focus or becomes visible. Default true. */
  onFocus?: boolean;
};

export interface UpdateCheck<B extends BuildPayload = BuildPayload> {
  /** The newest version the server reported. */
  latest: Ref<string | undefined>;
  /** The newest build the server reported (only with `fetchBuild`; stays `undefined` with `fetchVersion`). */
  build: Ref<B | undefined>;
  updateAvailable: ComputedRef<boolean>;
  /** True when the last check failed (the page keeps working; the next check tries again). */
  failed: Ref<boolean>;
  check: () => Promise<void>;
  stop: () => void;
}

/**
 * Notice that the server runs another version than this page. It only reports `updateAvailable`: it never reloads,
 * so the user finishes what they are doing (see `UiUpdatePrompt`). Polls on an interval and when the tab regains
 * focus; stops with the component or effect scope that created it.
 */
export function useUpdateCheck<B extends BuildPayload = BuildPayload>(options: UpdateCheckOptions<B>): UpdateCheck<B> {
  const latest = ref<string | undefined>();
  const build = ref<B>();
  const failed = ref(false);
  let running = false;

  async function check(): Promise<void> {
    if (running) return;
    running = true;
    try {
      if (options.fetchBuild === undefined) {
        latest.value = (await options.fetchVersion()) ?? latest.value;
      } else {
        const reported = await options.fetchBuild();
        build.value = reported ?? build.value;
        latest.value = reported?.version ?? latest.value;
      }
      failed.value = false;
    } catch {
      failed.value = true;
    } finally {
      running = false;
    }
  }

  const onVisible = (): void => {
    if (document.visibilityState === "visible") void check();
  };
  const onFocus = (): void => void check();
  const interval = options.intervalMs ?? 300_000;
  const timer = interval > 0 ? setInterval(() => void check(), interval) : undefined;
  const watchFocus = options.onFocus ?? true;
  if (watchFocus) {
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
  }

  function stop(): void {
    if (timer !== undefined) clearInterval(timer);
    window.removeEventListener("focus", onFocus);
    document.removeEventListener("visibilitychange", onVisible);
  }
  if (getCurrentScope() !== undefined) onScopeDispose(stop);

  const updateAvailable = computed(() => latest.value !== undefined && latest.value !== toValue(options.current));
  return { latest, build, updateAvailable, failed, check, stop };
}

/** One `## [x.y.z] - date` block of a changelog. */
export interface ChangelogVersion {
  /** `Unreleased` for the open block. */
  version: string;
  date?: string | undefined;
  unreleased: boolean;
  sections: { title: string; items: string[] }[];
}

/** Read a Keep-a-Changelog markdown file: versions, their `###` sections and the bullets (wrapped lines joined). */
export function parseChangelog(markdown: string): ChangelogVersion[] {
  const versions: ChangelogVersion[] = [];
  let section: { title: string; items: string[] } | undefined;
  let item: string[] | undefined;
  const closeItem = (): void => {
    if (item !== undefined && section !== undefined) section.items.push(item.join(" "));
    item = undefined;
  };
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^##\s+\[?([^\]\s]+)\]?(?:\s+-\s+(\S+))?/.exec(line);
    if (heading !== null && !line.startsWith("###")) {
      closeItem();
      section = undefined;
      const version = heading[1] ?? "";
      versions.push({ version, date: heading[2], unreleased: version.toLowerCase() === "unreleased", sections: [] });
      continue;
    }
    const current = versions.at(-1);
    if (current === undefined) continue;
    // Not `(.+?)\s*$`: ReDoS.
    const title = /^###\s+(\S.*)$/.exec(line);
    if (title !== null) {
      closeItem();
      section = { title: title[1]?.trimEnd() ?? "", items: [] };
      current.sections.push(section);
    } else if (/^\s*[-*]\s+/.test(line)) {
      closeItem();
      item = [line.replace(/^\s*[-*]\s+/, "").trim()];
    } else if (item !== undefined && line.trim() !== "") {
      item.push(line.trim());
    } else if (line.trim() === "") {
      closeItem();
    }
  }
  closeItem();
  return versions;
}

const SEEN_PREFIX = "ui.whatsnew.v1.";

/** The released versions newer than `lastSeen` and not newer than `current`, newest first. */
export function versionsSince(versions: readonly ChangelogVersion[], lastSeen: string, current: string): ChangelogVersion[] {
  return versions
    .filter((entry) => !entry.unreleased && compareVersions(entry.version, lastSeen) > 0 && compareVersions(entry.version, current) <= 0)
    .sort((a, b) => compareVersions(b.version, a.version));
}

export interface WhatsNewOptions {
  versions: readonly ChangelogVersion[];
  /** The version this page runs. */
  current: string;
  /** Names the remembered value, so two apps on one origin do not share it. */
  storageKey?: string;
  /** Overrides the remembered version. */
  lastSeen?: string | undefined;
  storage?: KeyValueStorage | undefined;
}

export interface WhatsNew {
  entries: Ref<ChangelogVersion[]>;
  lastSeen: Ref<string | undefined>;
  /** Remember `version` (default: the current one): the entries up to it are not shown again. */
  markSeen: (version?: string) => void;
}

/**
 * What changed since this browser last saw the app. A browser that has never seen it gets no entries (a new user has
 * nothing to compare with) and is marked as having seen the current version.
 */
export function useWhatsNew(options: WhatsNewOptions): WhatsNew {
  const key = SEEN_PREFIX + (options.storageKey ?? "app");
  const stored = readJson(key, options.storage);
  const remembered = typeof stored === "string" ? stored : undefined;
  const lastSeen = ref<string | undefined>(options.lastSeen ?? remembered);
  if (lastSeen.value === undefined) {
    lastSeen.value = options.current;
    writeJson(key, options.current, options.storage);
  }
  const entries = computed(() => versionsSince(options.versions, lastSeen.value ?? options.current, options.current));
  function markSeen(version: string = options.current): void {
    lastSeen.value = version;
    writeJson(key, version, options.storage);
  }
  return { entries, lastSeen, markSeen };
}
