<script setup lang="ts">
import { onBeforeUnmount, onMounted, onUpdated, ref, useId } from "vue";

import "./tooltip.css";

/**
 * A short description of the control it wraps, in a small bubble (WCAG 1.4.13: dismissable, hoverable, persistent). It
 * opens on hover and on focus (Tab), stays open while the pointer is on the bubble, and closes on Escape, on blur
 * and when the pointer leaves. Escape is taken only while the bubble is open, so a closed tooltip never steals it from
 * a parent dialog. The bubble is `role="tooltip"` and its id goes into the `aria-describedby` of the trigger: the first
 * focusable element in the default slot (the wrapper itself with `focusable`), so an icon-only button keeps its
 * `aria-label` as the name and the tooltip is its description. The slot also gets `describedby` to bind by hand. Never
 * put information only here: the bubble explains, the control carries the meaning. The text is the `text` prop or the
 * `content` slot; `placement` is `end` (default, beside the control), `start`, `bottom` or `top`. Defaulting to `end`
 * keeps a focused button's tooltip off adjacent rows in a stacked list. The bubble is positioned over the page, so
 * showing it never moves the layout; the fade is off under `prefers-reduced-motion`.
 */
const props = withDefaults(
  defineProps<{ text?: string; placement?: "end" | "start" | "bottom" | "top"; focusable?: boolean }>(),
  { text: "", placement: "end", focusable: false },
);

const id = useId();
const root = ref<HTMLElement | null>(null);
const hovered = ref(false);
const focused = ref(false);
const open = ref(false);

const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
let linked: HTMLElement | null = null;

function trigger(): HTMLElement | null {
  const el = root.value;
  if (el === null || props.focusable) return el;
  const first = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].find((node) => node.closest(".ui-tooltip__bubble") === null);
  return first ?? el;
}

function tokens(el: HTMLElement): string[] {
  return (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((token) => token !== "");
}

function unlink(): void {
  if (linked === null) return;
  const rest = tokens(linked).filter((token) => token !== id);
  if (rest.length > 0) linked.setAttribute("aria-describedby", rest.join(" "));
  else linked.removeAttribute("aria-describedby");
  linked = null;
}

function link(): void {
  const el = trigger();
  if (el !== linked) unlink();
  if (el === null) return;
  const current = tokens(el);
  if (!current.includes(id)) el.setAttribute("aria-describedby", [...current, id].join(" "));
  linked = el;
}

function update(): void {
  const next = hovered.value || focused.value;
  if (next === open.value) return;
  open.value = next;
  if (next) window.addEventListener("keydown", onEscape, true);
  else window.removeEventListener("keydown", onEscape, true);
}

// Window, capture phase, and only while open: it runs before a dialog's own Escape handler and stops the event, so
// the first Escape closes the bubble and the next one reaches the dialog.
function onEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  hovered.value = false;
  focused.value = false;
  update();
}

function onEnter(): void {
  hovered.value = true;
  update();
}
function onLeave(): void {
  hovered.value = false;
  update();
}
function onFocusIn(): void {
  focused.value = true;
  update();
}
function onFocusOut(event: FocusEvent): void {
  if (event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget) === true) return;
  focused.value = false;
  update();
}

onMounted(link);
onUpdated(link);
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onEscape, true);
  unlink();
});
</script>

<template>
  <span
    ref="root"
    class="ui-tooltip"
    :class="`ui-tooltip--${placement}`"
    :tabindex="focusable ? 0 : undefined"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <slot :describedby="id" />
    <span :id="id" class="ui-tooltip__bubble" role="tooltip" :hidden="!open"><slot name="content">{{ text }}</slot></span>
  </span>
</template>
