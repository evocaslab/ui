<script setup lang="ts">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import "./lists/lists.css";
import "./pinnedLinks.css";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from "vue";

import { fmt, useListText } from "./lists/listText";
import { isPlainClick } from "./pages/pageHeader";
import type { Pin, Pins } from "./shell/pins";

/** Whether a pin can still open: the page exists and the user may open it (`gone`: no longer exists). */
export type PinAccess = "ok" | "gone" | "forbidden";

/**
 * The pins bar for the top bar or the nav drawer: one link chip per pin of `usePins`, each with a menu to rename,
 * move earlier or later, and unpin. `resolve` turns a stored location into the link's `href`, `labelOf` gives the
 * page's own name when the user has not renamed the pin. With `isAccessible`, a `forbidden` pin is hidden (a role can
 * come back) and a `gone` pin is greyed with a notice that offers to remove them; nothing is removed until the user
 * says so. A pin shows once its check is in; a new `isAccessible` function asks again. `group` draws them as the
 * menu's "Pinned pages" group (a vertical list under a heading), which `UiAppShell` does for its `pinned` prop.
 * `navigate` takes a plain click on a chip (a router push) instead of the browser following `href`. Texts come from
 * the list texts (`pinsBar`, `pinMenu`, ...).
 */
// `"auto"` keeps "absent" apart from `false` (Vue turns an absent boolean prop into `false`).
const props = withDefaults(defineProps<{
  pins: Pins;
  resolve: (location: string) => string;
  labelOf: (location: string) => string;
  isAccessible?: (location: string) => PinAccess | PromiseLike<PinAccess>;
  /** The location of the page shown now; its chip gets `aria-current="page"`. */
  current?: string;
  /**
   * Collapse the chips into one button (the current pin's name, or "Pinned pages") that opens the list. Absent: it
   * collapses by itself on a viewport under 40rem wide (a phone), so the bar never takes a second row there.
   */
  compact?: boolean | "auto";
  /** The menu's group: a vertical list under the heading "Pinned pages"; never collapsed. */
  group?: boolean;
  navigate?: (location: string) => void;
}>(), { compact: "auto", group: false });
const narrow = ref(false);
let query: MediaQueryList | undefined;
const onQuery = (event: MediaQueryListEvent): void => {
  narrow.value = event.matches;
};
onMounted(() => {
  if (typeof window.matchMedia !== "function") return;
  query = window.matchMedia("(max-width: 40rem)");
  narrow.value = query.matches;
  query.addEventListener("change", onQuery);
});
onBeforeUnmount(() => query?.removeEventListener("change", onQuery));
const collapsed = computed(() => !props.group && (props.compact === "auto" ? narrow.value : props.compact));
function follow(event: MouseEvent, location: string): void {
  if (props.navigate === undefined || !isPlainClick(event)) return;
  event.preventDefault();
  props.navigate(location);
}
const text = useListText();
const root = useTemplateRef<HTMLElement>("root");
const access = shallowRef(new Map<string, PinAccess>());
const editing = ref<string | null>(null);
const draft = ref("");

function learn(location: string, result: PinAccess): void {
  access.value = new Map(access.value).set(location, result);
}
watch(
  [() => props.pins.pins.value, () => props.isAccessible],
  ([list, check], [, before]) => {
    if (before !== undefined && check !== before) access.value = new Map();
    for (const { location } of list) {
      if (access.value.has(location)) continue;
      const result = props.isAccessible?.(location) ?? "ok";
      if (typeof result === "string") learn(location, result);
      else
        Promise.resolve(result).then(
          (value) => {
            learn(location, value);
          },
          () => {
            learn(location, "forbidden");
          },
        );
    }
  },
  { immediate: true },
);

const shown = computed(() => props.pins.pins.value.filter((pin) => ["ok", "gone"].includes(access.value.get(pin.location) ?? "")));
const gone = computed(() => shown.value.filter((pin) => access.value.get(pin.location) === "gone"));
const name = (pin: Pin): string => pin.label ?? props.labelOf(pin.location);
const summaryText = computed(() => {
  const here = shown.value.find((pin) => pin.location === props.current);
  return here ? name(here) : text.pinsBar;
});
const item = (location: string): HTMLElement | null | undefined => root.value?.querySelector<HTMLElement>(`[data-pin="${CSS.escape(location)}"]`);

function closeMenu(location: string): void {
  const details = item(location)?.querySelector("details");
  if (details) details.open = false;
}
/** Escape on the collapsed list closes it with focus back on its button (an open item menu takes the key first). */
function collapseEscape(event: KeyboardEvent): void {
  const outer = root.value?.querySelector<HTMLDetailsElement>("details.ui-pins__collapse");
  if (!outer?.open || event.defaultPrevented) return;
  event.preventDefault();
  outer.open = false;
  outer.querySelector<HTMLElement>(":scope > summary")?.focus();
}
/** Arrow keys, Home and End step between the pin links; Tab order stays as it was (every link is still a tab stop). */
function arrows(event: KeyboardEvent): void {
  const target = event.target;
  if (!(target instanceof HTMLElement) || !target.classList.contains("ui-pins__link")) return;
  const links = [...(root.value?.querySelectorAll<HTMLElement>("a.ui-pins__link") ?? [])];
  const at = links.indexOf(target);
  if (at < 0) return;
  const last = links.length - 1;
  const keys: Record<string, number> = { ArrowDown: Math.min(at + 1, last), ArrowRight: Math.min(at + 1, last), ArrowUp: Math.max(at - 1, 0), ArrowLeft: Math.max(at - 1, 0), Home: 0, End: last };
  const to = keys[event.key];
  if (to === undefined) return;
  event.preventDefault();
  links[to]?.focus();
}
function escape(event: KeyboardEvent, location: string): void {
  const details = item(location)?.querySelector("details");
  if (details?.open !== true) return;
  event.preventDefault();
  details.open = false;
  details.querySelector("summary")?.focus();
}

async function move(location: string, direction: "earlier" | "later"): Promise<void> {
  // Step past pins that are hidden here, so the chip always changes place on the bar.
  const at = shown.value.findIndex((pin) => pin.location === location);
  const neighbour = shown.value[direction === "earlier" ? at - 1 : at + 1]?.location;
  if (neighbour === undefined) return;
  const order = (): string[] => props.pins.pins.value.map((pin) => pin.location);
  const before = (): boolean => order().indexOf(location) < order().indexOf(neighbour);
  const wanted = direction === "earlier";
  for (let step = 0; before() !== wanted && step < order().length; step += 1) props.pins.move(location, direction);
  await nextTick();
  const menu = item(location);
  (menu?.querySelector<HTMLElement>(`[data-move="${direction}"]:not(:disabled)`) ?? menu?.querySelector<HTMLElement>("[data-move]:not(:disabled)"))?.focus();
}

async function startRename(pin: Pin): Promise<void> {
  closeMenu(pin.location);
  draft.value = name(pin);
  editing.value = pin.location;
  await nextTick();
  item(pin.location)?.querySelector("input")?.select();
}
async function finishRename(save: boolean): Promise<void> {
  const location = editing.value;
  if (location === null) return;
  editing.value = null;
  if (save) props.pins.rename(location, draft.value === props.labelOf(location) ? "" : draft.value);
  await nextTick();
  item(location)?.querySelector<HTMLElement>(".ui-pins__link")?.focus();
}

async function unpin(location: string): Promise<void> {
  const at = shown.value.findIndex((pin) => pin.location === location);
  props.pins.remove(location);
  await nextTick();
  const next = shown.value[Math.min(at, shown.value.length - 1)];
  if (next) item(next.location)?.querySelector("summary")?.focus();
}
function removeGone(): void {
  for (const pin of gone.value) props.pins.remove(pin.location);
}
// "Unpin" and "Remove gone pages" take their own button away.
useFocusWhenRemoved(() => [shown.value.length, gone.value.length], () => root.value);
</script>

<template>
  <nav v-if="shown.length > 0" ref="root" class="ui-pins" :class="{ 'ui-pins--group': group }" :aria-label="text.pinsBar">
    <p v-if="group" class="ui-pins__heading" aria-hidden="true">{{ text.pinsBar }}</p>
    <component :is="collapsed ? 'details' : 'div'" :class="collapsed ? 'ui-list__pop ui-pins__collapse' : 'ui-pins__wrap'" @keydown.esc="collapsed && collapseEscape($event)">
      <summary v-if="collapsed" class="ui-list__btn ui-pins__collapse-btn" :title="text.pinsBar">
        <span class="ui-pins__collapse-name">{{ summaryText }}</span>
        <span aria-hidden="true">▾</span>
      </summary>
    <ul class="ui-pins__list" @keydown="arrows">
      <li v-for="(pin, index) in shown" :key="pin.location" class="ui-pins__item" :data-pin="pin.location">
        <input
          v-if="editing === pin.location"
          v-model="draft"
          class="ui-pins__input"
          :aria-label="fmt(text.pinRenameField, { n: name(pin) })"
          @keydown.enter.prevent="finishRename(true)"
          @keydown.esc.prevent="finishRename(false)"
          @blur="finishRename(true)"
        />
        <a
          v-else-if="access.get(pin.location) === 'ok'"
          class="ui-pins__link"
          :href="resolve(pin.location)"
          :aria-current="current === pin.location ? 'page' : undefined"
          @click="follow($event, pin.location)"
          >{{ name(pin) }}</a
        >
        <span v-else class="ui-pins__link ui-pins__link--gone"
          >{{ name(pin) }}<span class="ui-sr"> ({{ fmt(text.pinGone, { n: name(pin) }) }})</span></span
        >
        <details class="ui-list__pop ui-pins__menu" @keydown.esc="escape($event, pin.location)">
          <summary class="ui-list__btn" :aria-label="fmt(text.pinMenu, { n: name(pin) })" :title="fmt(text.pinMenu, { n: name(pin) })">⋮</summary>
          <div>
            <button v-if="access.get(pin.location) === 'ok'" type="button" class="ui-list__btn" @click="startRename(pin)">{{ text.pinRename }}</button>
            <button type="button" class="ui-list__btn" data-move="earlier" v-bind="held(index === 0)" @click="move(pin.location, 'earlier')">
              {{ fmt(text.pinMoveEarlier, { n: name(pin) }) }}
            </button>
            <button type="button" class="ui-list__btn" data-move="later" v-bind="held(index === shown.length - 1)" @click="move(pin.location, 'later')">
              {{ fmt(text.pinMoveLater, { n: name(pin) }) }}
            </button>
            <button type="button" class="ui-list__btn ui-list__btn--danger" @click="unpin(pin.location)">{{ fmt(text.pinUnpin, { n: name(pin) }) }}</button>
          </div>
        </details>
      </li>
    </ul>
    </component>
    <p v-if="gone.length > 0" class="ui-pins__notice">
      {{ fmt(text.pinsGone, { n: gone.length }) }}
      <button type="button" class="ui-list__btn" @click="removeGone">{{ text.pinsRemoveGone }}</button>
    </p>
  </nav>
</template>
