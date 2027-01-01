import { getCurrentScope, onScopeDispose, shallowRef, type Ref, type ShallowRef } from "vue";

import { readJson, writeJson, type KeyValueStorage } from "../lists/storage";
import { sharedShortcuts, useShortcuts, type Command, type ShortcutRegistry } from "./shortcuts";
import { useShellText } from "./shellText";

/** A palette command: the shared `Command` (id, label, group, kind, keywords, keys, when, run). */
export type PaletteCommand = Command;

/** Async source of extra palette matches for a non-empty query; abort `signal` when superseded or closed. */
export type CommandProvider = (query: string, signal: AbortSignal) => Promise<readonly Command[]>;

export interface CommandRegistry {
  /** The registered commands in registration order; a reactive list the palette takes as `commands`. */
  commands: Readonly<ShallowRef<readonly Command[]>>;
  /** Add commands; the returned function removes them. A later command with the same id replaces the earlier one. */
  register: (commands: Command | readonly Command[]) => () => void;
}

/** A separate registry (tests, an app with two palettes). `useCommands` uses `sharedCommands` by default. */
export function createCommands(): CommandRegistry {
  const commands = shallowRef<readonly Command[]>([]);
  return {
    commands,
    register(added) {
      const list = Array.isArray(added) ? [...(added as readonly Command[])] : [added as Command];
      const ids = new Set(list.map((command) => command.id));
      commands.value = [...commands.value.filter((command) => !ids.has(command.id)), ...list];
      return () => {
        commands.value = commands.value.filter((command) => !list.includes(command));
      };
    },
  };
}

/** The registry the palette helpers share when the app does not pass its own. */
export const sharedCommands: CommandRegistry = createCommands();

/**
 * Register `commands` for the life of the calling component (or effect scope); they leave the list when it ends. Pages
 * call it with what they can do ("New item"); the app mounts one `UiCommandPalette` with `:commands="registry.commands.value"`.
 * Give a command `when` to show it only in some state; it is read again on every change.
 */
export function useCommands(commands: readonly Command[] = [], registry: CommandRegistry = sharedCommands): CommandRegistry {
  const remove = registry.register(commands);
  if (getCurrentScope() !== undefined) onScopeDispose(remove);
  return registry;
}

export interface CommandRecents {
  /** Ids of the commands run last, newest first. */
  ids: Readonly<ShallowRef<readonly string[]>>;
  remember: (id: string) => void;
}

export interface RecentsOptions {
  /** localStorage key; without it the list lives in memory only (and SSR-safe: nothing touches storage on the server). */
  storageKey?: string | undefined;
  storage?: KeyValueStorage | undefined;
  /** How many to keep, default 5. */
  limit?: number | undefined;
}

/** The recent-commands list the palette shows first. */
export function createRecents(options: RecentsOptions = {}): CommandRecents {
  const limit = options.limit ?? 5;
  const key = options.storageKey ?? "ui.recents";
  const stored = key === undefined ? undefined : readJson(key, options.storage);
  const initial = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === "string").slice(0, limit) : [];
  const ids = shallowRef<readonly string[]>(initial);
  return {
    ids,
    remember(id) {
      ids.value = [id, ...ids.value.filter((other) => other !== id)].slice(0, limit);
      if (key !== undefined) writeJson(key, ids.value, options.storage);
    },
  };
}

/**
 * Open the palette from the keyboard: Ctrl/Cmd+K anywhere, and `/` when no field has focus (a single-key binding, so it
 * never fires while typing and follows the registry's single-key switch). Bound for the life of the calling component.
 */
export function useCommandPaletteKeys(open: Ref<boolean>, registry: ShortcutRegistry = sharedShortcuts): ShortcutRegistry {
  const text = useShellText();
  const show = (): void => {
    open.value = true;
  };
  return useShortcuts(
    [
      { id: "palette", keys: "mod+k", label: text.paletteOpen, group: text.paletteGroupGeneral, run: show },
      { id: "palette-slash", keys: "/", label: text.paletteOpen, group: text.paletteGroupGeneral, run: show },
    ],
    registry,
  );
}
