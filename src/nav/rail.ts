import { computed, ref, watch, type Ref } from "vue";

import { readJson, writeJson, type KeyValueStorage } from "../lists/storage";

/** How the wide menu shows: the full menu, the icon rail, or hidden (the menu button in the bar opens the drawer). */
export type MenuMode = "expanded" | "rail" | "hidden";

export interface RailMode {
  /** The menu mode; writing it remembers it. */
  mode: Ref<MenuMode>;
  /** True while the menu is the icon rail; pass it to `UiNav :collapsed` / `UiNavDrawer`. Writing it sets `rail` or `expanded`. */
  collapsed: Ref<boolean>;
  /** Switches between `expanded` and `rail` (from `hidden` it goes to `rail`). */
  toggle: () => void;
}

/** Reads a stored value: the old booleans (`true` rail, `false` expanded) and the mode names; anything else is `expanded`. */
function readMode(value: unknown): MenuMode {
  if (value === true || value === "rail") return "rail";
  if (value === "hidden") return "hidden";
  return "expanded";
}

/**
 * The menu mode, remembered in this browser under `ui.rail.<key>.v1` (default key `nav`). `rail` and `expanded` are
 * stored as `true` and `false` (the format before `hidden` existed, so an older reader keeps working), `hidden` as the
 * string.
 */
export function useRailMode(key = "nav", storage?: KeyValueStorage): RailMode {
  const storageKey = `ui.rail.${key}.v1`;
  const mode = ref<MenuMode>(readMode(readJson(storageKey, storage)));
  watch(mode, (value) => writeJson(storageKey, value === "hidden" ? value : value === "rail", storage));
  const collapsed = computed({
    get: () => mode.value === "rail",
    set: (value: boolean) => void (mode.value = value ? "rail" : "expanded"),
  });
  return { mode, collapsed, toggle: () => void (collapsed.value = !collapsed.value) };
}
