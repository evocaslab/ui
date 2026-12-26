<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, useId } from "vue";

import "./tooltip.css";

/**
 * A short description of the control it wraps, in a small bubble (WCAG 1.4.13: dismissable, hoverable, persistent). It
 * opens on hover and on focus (Tab), stays open while the pointer is on the bubble, and closes on Escape, on blur
 * and when the pointer leaves. Escape is taken only while the bubble is open, so a closed tooltip never steals it from
 * a parent dialog. The bubble is `role="tooltip"` and its id goes into the `aria-describedby` of the trigger: the first
 * focusable element in the default slot (the wrapper itself with `focusable`), so an icon-only button keeps its
 * `aria-label` as the name and the tooltip is its description. The slot also gets `describedby` to bind by hand. Never
 * put information only here: the bubble explains, the control carries the meaning. The text is the `text` prop or the
 * `content` slot; `placement` is `bottom` (default), `top` or `end` (beside the trigger, so in a stacked list of icon buttons the bubble never covers the row above or below). The bubble is positioned over the page, so showing it
 * never moves the layout; where it would run past the side of the window it opens towards the other side; the fade is off under `prefers-reduced-motion`.
 */
const props = withDefaults(
  defineProps<{ text?: string; placement?: "bottom" | "top" | "end"; focusable?: boolean }>(),
  { text: "", placement: "bottom", focusable: false },
);

const id = useId();
const root = ref<HTMLElement | null>(null);
const bubble = ref<HTMLElement | null>(null);
const flipped = ref(false);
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

// A bubble past the window's edge would be cut off and make the page scroll sideways. It turns only where the other side
// has the room.
async function keepInside(): Promise<void> {
  flipped.value = false;
  await nextTick();
  if (!open.value || root.value === null || bubble.value === null) return;
  const box = bubble.value.getBoundingClientRect();
  const anchor = root.value.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const beside = props.placement === "end";
  const gap = beside ? Math.max(box.left - anchor.right, anchor.left - box.right, 0) : 0;
  flipped.value =
    getComputedStyle(root.value).direction === "rtl"
      ? box.left < 0 && (beside ? anchor.right + gap : anchor.left) + box.width <= width
      : box.right > width && (beside ? anchor.left - gap : anchor.right) - box.width >= 0;
}

function update(): void {
  const next = hovered.value || focused.value;
  if (next === open.value) return;
  open.value = next;
  if (next) {
    window.addEventListener("keydown", onEscape, true);
    void keepInside();
  } else window.removeEventListener("keydown", onEscape, true);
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
    :class="[`ui-tooltip--${placement}`, { 'ui-tooltip--flip': flipped }]"
    :tabindex="focusable ? 0 : undefined"
    @mouseenter="onEnter"
    @mouseleave="onLeave"
    @focusin="onFocusIn"
    @focusout="onFocusOut"
  >
    <slot :describedby="id" />
    <span :id="id" ref="bubble" class="ui-tooltip__bubble" role="tooltip" :hidden="!open"><slot name="content">{{ text }}</slot></span>
  </span>
</template>
