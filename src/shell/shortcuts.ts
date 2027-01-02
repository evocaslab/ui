import { getCurrentScope, onScopeDispose, ref, shallowRef, watch, type Ref, type ShallowRef } from "vue";

import type { NavColor } from "../nav/navDefinition";

/** A named action the user can run: from the command palette, and (with `keys`) from the keyboard. */
export interface Command {
  id: string;
  label: string;
  /** Heading in the palette and the shortcuts help, e.g. "Navigation". */
  group?: string | undefined;
  /** Short kind badge shown on each result row in the palette (e.g. "Page", "Action", "Item"). */
  kind?: string | undefined;
  /** Shown beside the label; for a registered shortcut it is also the binding. */
  keys?: string | undefined;
  /** An SVG path on a 24 by 24 grid (as `@mdi/js` exports them), drawn before the label in the palette; decorative. */
  icon?: string | undefined;
  /** Tints the icon in the palette (the menu's group colours); a second cue beside the label, never a meaning. */
  color?: NavColor | undefined;
  /** Extra words the search matches besides the label and the group (synonyms: "logout" for "Sign out"). */
  keywords?: readonly string[] | undefined;
  /** Return false to hide the command for now (the palette asks again on every change; a shortcut is switched off too). */
  when?: (() => boolean) | undefined;
  run: () => void;
}

/**
 * A command that is bound to `keys`: `mod+k`, `?`, `alt+n`. `mod` is Cmd on macOS and Ctrl elsewhere. Write a symbol
 * as the character the key types (`?`, not `shift+/`); `shift` in a binding means Shift must be held.
 */
export interface Shortcut extends Command {
  keys: string;
}

/**
 * Keys that a component handles itself while focus is inside it (a list, a chart): the help lists them, the registry
 * never runs them and the command palette does not see them. Each entry of `keys` is one binding, written as in a
 * `Shortcut`.
 */
export interface KeyHint {
  id: string;
  label: string;
  group?: string | undefined;
  keys: readonly string[];
  /** Return false to leave the row out for now. */
  when?: (() => boolean) | undefined;
}

export interface ShortcutRegistry {
  /** The registered shortcuts, in registration order (for the help dialog). */
  shortcuts: Readonly<ShallowRef<readonly Shortcut[]>>;
  /** Add shortcuts; the returned function removes them. A later binding of the same keys wins. */
  register: (shortcuts: Shortcut | readonly Shortcut[]) => () => void;
  /** The registered key hints, for the help dialog. */
  hints: Readonly<ShallowRef<readonly KeyHint[]>>;
  /** Add key hints; the returned function removes them. */
  hint: (hints: readonly KeyHint[]) => () => void;
  /**
   * Whether single-key bindings (no Ctrl, Meta or Alt: `?`, `[`, `g`) run. Off, only bindings with a modifier fire
   * (WCAG 2.1.4 Character Key Shortcuts: a way to turn them off). The app stores the choice and sets it back.
   */
  singleKeys: Ref<boolean>;
  /** Run the shortcut that matches the event; true when one ran (the event's default is prevented). */
  handle: (event: KeyboardEvent) => boolean;
}

interface Parsed {
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
}

export function isMac(): boolean {
  return typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
}

function parse(keys: string, mac: boolean): Parsed {
  const parts = keys.split("+").map((part) => part.trim().toLowerCase());
  // A lone "+" key splits into two empty parts.
  const key = keys.endsWith("++") || keys === "+" ? "+" : (parts[parts.length - 1] ?? "");
  const mods = new Set(parts.slice(0, -1));
  return {
    ctrl: mods.has("ctrl") || (mods.has("mod") && !mac),
    meta: mods.has("meta") || (mods.has("mod") && mac),
    alt: mods.has("alt"),
    shift: mods.has("shift"),
    key,
  };
}

const TYPING = new Set(["INPUT", "TEXTAREA", "SELECT"]);

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (TYPING.has(target.tagName) || target.isContentEditable);
}

/** True for a binding with no Ctrl, Meta or Alt: the kind that can be switched off and never fires while typing. */
export function isSingleKey(keys: string, mac: boolean = isMac()): boolean {
  const parsed = parse(keys, mac);
  return !(parsed.ctrl || parsed.meta || parsed.alt);
}

/** True for a binding that types a character with no modifier (`j`, `?`, `+`): a list or a chart drops these too. */
export function isCharacterKey(keys: string, mac: boolean = isMac()): boolean {
  return isSingleKey(keys, mac) && parse(keys, mac).key.length === 1;
}

const ARIA_KEY: Record<string, string> = { ctrl: "Control", control: "Control", "⌃": "Control", cmd: "Meta", "⌘": "Meta", meta: "Meta", "⌥": "Alt", option: "Alt", "⇧": "Shift" };

/**
 * The value of `aria-keyshortcuts` for `keys`: a binding (`mod+k` -> `Control+K`, `Meta+K` on macOS) or the caps an app
 * shows (`Ctrl K`, `⌘ K`), written with `+` or spaces.
 */
export function ariaKeyshortcuts(keys: string, mac: boolean = isMac()): string {
  const parts = keys.split(/[\s+]+/).filter(Boolean).map((part) => part.toLowerCase());
  // "+" itself, alone or last (`mod++`), is a key and not a separator; ARIA names it "Plus".
  if (keys === "+" || /[\s+]\+$/.test(keys)) parts.push("plus");
  return parts
    .map((part) => (part === "mod" ? (mac ? "Meta" : "Control") : (ARIA_KEY[part] ?? (part.length === 1 ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)))))
    .join("+");
}

/** The key caps for display: `["Ctrl", "K"]`, or `["⌘", "K"]` on macOS. */
export function formatKeys(keys: string, mac: boolean = isMac()): string[] {
  const parsed = parse(keys, mac);
  const caps: string[] = [];
  if (parsed.ctrl) caps.push(mac ? "⌃" : "Ctrl");
  if (parsed.alt) caps.push(mac ? "⌥" : "Alt");
  if (parsed.shift) caps.push(mac ? "⇧" : "Shift");
  if (parsed.meta) caps.push(mac ? "⌘" : "Meta");
  caps.push(parsed.key.length === 1 ? parsed.key.toUpperCase() : parsed.key.charAt(0).toUpperCase() + parsed.key.slice(1));
  return caps;
}

export function matches(keys: string, event: KeyboardEvent, mac: boolean): boolean {
  const parsed = parse(keys, mac);
  if (event.ctrlKey !== parsed.ctrl || event.metaKey !== parsed.meta || event.altKey !== parsed.alt) return false;
  // Shift is part of typing a printable symbol such as "?", so a symbol binding without `shift` takes either state.
  const symbol = parsed.key.length === 1 && !/[a-z0-9]/.test(parsed.key);
  if (event.shiftKey !== parsed.shift && (parsed.shift || !symbol)) return false;
  return event.key.toLowerCase() === parsed.key;
}

/**
 * One keyboard registry: `register` bindings, `handle` a `keydown`. A binding without Ctrl, Meta or Alt is ignored
 * while the user types in a field or a select, so "?" and single letters never steal typing. The registry does not
 * listen by itself: `useShortcuts` attaches one document listener while a component that uses it is mounted.
 */
export function createShortcuts(options: { mac?: boolean } = {}): ShortcutRegistry {
  const mac = options.mac ?? isMac();
  const shortcuts = shallowRef<readonly Shortcut[]>([]);
  const singleKeys = ref(true);
  const hints = shallowRef<readonly KeyHint[]>([]);
  return {
    shortcuts,
    singleKeys,
    hints,
    hint(added) {
      const list = [...added];
      hints.value = [...hints.value, ...list];
      return () => {
        hints.value = hints.value.filter((entry) => !list.includes(entry));
      };
    },
    register(added) {
      const list = Array.isArray(added) ? [...(added as readonly Shortcut[])] : [added as Shortcut];
      shortcuts.value = [...shortcuts.value, ...list];
      return () => {
        shortcuts.value = shortcuts.value.filter((shortcut) => !list.includes(shortcut));
      };
    },
    handle(event) {
      if (event.defaultPrevented || event.isComposing) return false;
      const typing = isTyping(event.target);
      for (const shortcut of [...shortcuts.value].reverse()) {
        if (shortcut.when?.() === false || !matches(shortcut.keys, event, mac)) continue;
        if (isSingleKey(shortcut.keys, mac) && (typing || !singleKeys.value)) continue;
        event.preventDefault();
        shortcut.run();
        return true;
      }
      return false;
    },
  };
}

/** The registry the shell components share when the app does not pass its own. */
export const sharedShortcuts: ShortcutRegistry = createShortcuts();

const listeners = new Map<ShortcutRegistry, { count: number; listener: (event: KeyboardEvent) => void }>();

/**
 * Register `shortcuts` for the life of the calling component (or effect scope) and listen to the document's `keydown`
 * for `registry` while any user of it is mounted. Returns the registry, whose `shortcuts` feed `UiShortcutsHelp`.
 */
export function useShortcuts(shortcuts: readonly Shortcut[] = [], registry: ShortcutRegistry = sharedShortcuts): ShortcutRegistry {
  const remove = registry.register(shortcuts);
  let entry = listeners.get(registry);
  if (entry === undefined) {
    entry = { count: 0, listener: (event) => void registry.handle(event) };
    listeners.set(registry, entry);
    document.addEventListener("keydown", entry.listener);
  }
  entry.count += 1;
  if (getCurrentScope() !== undefined) {
    onScopeDispose(() => {
      remove();
      const current = listeners.get(registry);
      if (current === undefined) return;
      current.count -= 1;
      if (current.count === 0) {
        document.removeEventListener("keydown", current.listener);
        listeners.delete(registry);
      }
    });
  }
  return registry;
}

/** Keep the key hints `source` returns in `registry` while the calling component lives; they follow its changes. */
export function useKeyHints(source: () => readonly KeyHint[], registry: ShortcutRegistry = sharedShortcuts): void {
  watch(
    source,
    (hints, _old, onCleanup) => {
      onCleanup(registry.hint(hints));
    },
    { immediate: true },
  );
}

/** True when every character of `word` appears in `text` in this order ("stg" in "settings"). */
function isSubsequence(word: string, text: string): boolean {
  let at = 0;
  for (const char of text) {
    if (char === word[at]) at += 1;
    if (at === word.length) return true;
  }
  return word.length === 0;
}

/**
 * Commands that match every word of `query` (case-insensitive), best-first: the label starts with the first word, then
 * the label, group or keywords contain every word, then a fuzzy match (each word's letters in order, "stg" for
 * "settings"; words of under 3 letters never match fuzzily). Ties keep the given order.
 */
export function filterCommands<T extends Command>(commands: readonly T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...commands];
  const scored: { command: T; score: number }[] = [];
  for (const command of commands) {
    const label = command.label.toLowerCase();
    const haystack = `${label} ${(command.group ?? "").toLowerCase()} ${(command.keywords ?? []).join(" ").toLowerCase()}`;
    if (words.every((word) => haystack.includes(word))) {
      scored.push({ command, score: label.startsWith(words[0] ?? "") ? 0 : 1 });
    } else if (words.every((word) => haystack.includes(word) || (word.length >= 3 && isSubsequence(word, label)))) {
      scored.push({ command, score: 2 });
    }
  }
  return scored.sort((a, b) => a.score - b.score).map((entry) => entry.command);
}
