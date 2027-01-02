/**
 * Pinned pages wired to the app's menu and router in one call: `usePinnedPages` turns the pins of `usePins` into the
 * "Pinned pages" group of `UiAppShell` (`pinned`) and the "go to" commands of `UiCommandPalette`. A pin is a page pin
 * (a menu entry's id, `encodeLocation`) or a view pin (`view:<list id>/<name>`), which opens the list on that view.
 */

import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue";
import { useRoute, useRouter, type Router } from "vue-router";

import { useListText } from "../lists/listText";
import { OPEN_VIEW_KEY } from "../lists/listViews";
import { visibleNav, type NavChild, type NavGroup } from "../nav/navDefinition";
import type { PinAccess } from "../UiPinnedLinks.vue";
import { decodeLocation, encodeLocation } from "./location";
import type { Pin, Pins } from "./pins";
import type { Command } from "./shortcuts";
import { parseViewPin } from "./viewPins";

/** A list page whose saved views may be pinned: the list definition's `id`, its route path and its `urlPrefix`. */
export interface PinnedList {
  id: string;
  to: string;
  urlPrefix?: string;
}

export interface PinnedPagesOptions {
  pins: Pins;
  /** The menu definition (`defineNav`): it names the pages, and its permissions decide which pins show. */
  nav: MaybeRefOrGetter<readonly NavGroup[]>;
  lists?: readonly PinnedList[];
  /** The same check the menu gets; a pin of a page it refuses is hidden. */
  can?: (permission: string) => boolean;
  /** The query keys a page pin may keep, per page id; none by default. */
  pinnableKeys?: (id: string) => readonly string[];
  /** The app's own check, asked for a pin that passed the menu's (for example: does the saved view still exist). */
  isAccessible?: (location: string) => PinAccess | PromiseLike<PinAccess>;
}

/** The props `UiPinnedLinks` gets from `usePinnedPages`. */
export interface PinnedLinksData {
  pins: Pins;
  resolve: (location: string) => string;
  labelOf: (location: string) => string;
  isAccessible: (location: string) => PinAccess | PromiseLike<PinAccess>;
  current: string;
  navigate: (location: string) => void;
}

export interface PinnedPages {
  /** For `UiAppShell`'s `pinned` prop; `v-bind` it to `UiPinnedLinks` to draw the pins anywhere else. */
  links: ComputedRef<PinnedLinksData>;
  /** One "go to" command per pin, in the user's order; put them first in the palette's `commands`. */
  commands: ComputedRef<Command[]>;
}

interface Target {
  path: string;
  query: Record<string, string>;
}

function flatten(groups: readonly NavGroup[]): NavChild[] {
  return groups.flatMap((group) => group.items.flatMap((item) => [item, ...(item.items ?? [])]));
}

const idOf = (location: string): string => location.split("?")[0] ?? location;

/** What the stored locations mean against the menu and the lists: where each leads, its name, who may open it. */
function pinPlaces(options: PinnedPagesOptions, router: Router) {
  const entries = computed(() => flatten(toValue(options.nav)));
  const listOf = (id: string): PinnedList | undefined => options.lists?.find((list) => list.id === id);
  const viewKeyOf = (list: PinnedList): string => (list.urlPrefix ?? "") + OPEN_VIEW_KEY;
  const pageAt = (path: string): NavChild | undefined => entries.value.find((item) => router.resolve(item.to).path === path);
  const keysOf = (location: string): readonly string[] => options.pinnableKeys?.(idOf(location)) ?? [];
  const entryOf = (location: string): NavChild | undefined => entries.value.find((entry) => entry.id === idOf(location));

  function target(location: string): Target | null {
    const view = parseViewPin(location);
    if (view !== null) {
      const list = listOf(view.list);
      return list === undefined ? null : { path: list.to, query: { [viewKeyOf(list)]: view.name } };
    }
    const stored = decodeLocation(location, keysOf(location));
    const item = entryOf(location);
    if (stored === null || item === undefined) return null;
    const own = router.resolve(item.to);
    const ownQuery = Object.fromEntries(Object.entries(own.query).filter((pair): pair is [string, string] => typeof pair[1] === "string"));
    return { path: own.path, query: { ...ownQuery, ...stored.query } };
  }

  /** What the menu and its permissions say (the page exists, `can` allows it), then the app's own check. */
  function access(location: string, allowed: ReadonlySet<string>): PinAccess | PromiseLike<PinAccess> {
    const to = target(location);
    if (to === null) return "gone";
    const item = parseViewPin(location) === null ? entryOf(location) : pageAt(to.path);
    if (item !== undefined && !allowed.has(item.id)) return "forbidden";
    return options.isAccessible?.(location) ?? "ok";
  }
  // A new function when the menu or a permission changes, so `UiPinnedLinks` asks again; not on every navigation.
  const check = computed(() => {
    const allowed = new Set(flatten(visibleNav(toValue(options.nav), options.can)).map((item) => item.id));
    return (location: string) => access(location, allowed);
  });

  return {
    target,
    check,
    keysOf,
    viewKeyOf,
    labelOf: (location: string): string => parseViewPin(location)?.name ?? entryOf(location)?.label ?? location,
    /** The page a view pin's list is on, for a view pin. */
    pageOf: (location: string): string | undefined => {
      const view = parseViewPin(location);
      const list = view === null ? undefined : listOf(view.list);
      return list === undefined ? undefined : pageAt(list.to)?.label;
    },
  };
}

export function usePinnedPages(options: PinnedPagesOptions): PinnedPages {
  const route = useRoute();
  const router = useRouter();
  const text = useListText();
  const places = pinPlaces(options, router);

  function resolve(location: string): string {
    const to = places.target(location);
    return to === null ? "" : router.resolve(to).href;
  }
  function navigate(location: string): void {
    const to = places.target(location);
    if (to !== null) void router.push(to);
  }
  function isCurrent({ location }: Pin): boolean {
    const to = places.target(location);
    if (to === null || to.path !== route.path || !Object.entries(to.query).every(([key, value]) => route.query[key] === value)) return false;
    if (parseViewPin(location) !== null) return true;
    const onView = (options.lists ?? []).some((list) => list.to === route.path && route.query[places.viewKeyOf(list)] !== undefined);
    return !onView && encodeLocation(idOf(location), route.query, places.keysOf(location)) === location;
  }

  const links = computed<PinnedLinksData>(() => ({
    pins: options.pins,
    resolve,
    labelOf: places.labelOf,
    isAccessible: places.check.value,
    current: options.pins.pins.value.find(isCurrent)?.location ?? "",
    navigate,
  }));

  function command(pin: Pin): Command {
    return {
      id: `pin:${pin.location}`,
      label: pin.label ?? places.labelOf(pin.location),
      group: text.pinsBar,
      kind: places.pageOf(pin.location),
      // An async check cannot hold a command back: the page it opens refuses by itself.
      when: () => {
        const result = places.check.value(pin.location);
        return typeof result !== "string" || result === "ok";
      },
      run: () => {
        navigate(pin.location);
      },
    };
  }

  return { links, commands: computed(() => options.pins.pins.value.map(command)) };
}
