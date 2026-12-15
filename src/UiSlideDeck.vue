<script setup lang="ts">
import "./shell/shell.css";
import "./slideDeck.css";
import { computed, ref } from "vue";

import { useSwipe } from "./gestures/useSwipe";

/**
 * A deck of slides, one in view at a time, by the WAI-ARIA carousel pattern: the region has
 * `aria-roledescription="carousel"` and each slide `aria-roledescription="slide"` with a name "N of M: title"; the slide
 * in view is announced politely when it changes and the others are `inert`. `slides` holds the titles (they name the dots
 * and the announcement); the `slide` slot (scoped `index`, `title`, `active`) draws each one. `v-model` is the index.
 * Moves by the dots, the previous and next buttons, the keys (arrows, Space, Page Up and Down, Home, End, digits 1 to 9
 * to jump; `[` and `]` emit `group` with -1 or 1 for decks that group slides in tabs, L emits `language`, F toggles full
 * screen, ? opens a help list of these keys and Esc closes it), and the gestures of `useSwipe`: a drag that follows the finger (with resistance at the ends), a far or fast
 * flick, a tap in the left or right third, and a sideways wheel; a long press emits `longpress`. Vertical scrolling is
 * left to the browser. The `toolbar` slot sits beside the dots (a language toggle, for example). With reduced motion the
 * slides change without sliding. On print every slide is shown, one per page. The text props default to English.
 */
const props = withDefaults(
  defineProps<{
    /** The accessible name of the whole deck. */
    label: string;
    slides: readonly string[];
    previousLabel?: string;
    nextLabel?: string;
    /** The name of the dots group. */
    dotsLabel?: string;
    /** Announcement of the slide in view: `{n}`, `{total}` and `{title}` are filled in. */
    announcement?: string;
    /** Name of one dot: `{n}` and `{title}`. */
    dotLabel?: string;
    /** Title of the key help opened by ?. */
    helpTitle?: string;
    /** The rows of the key help: a key and what it does. */
    helpRows?: readonly { keys: string; text: string }[];
    /** Name of the button that closes the key help. */
    helpCloseLabel?: string;
  }>(),
  {
    previousLabel: "Previous slide",
    nextLabel: "Next slide",
    dotsLabel: "Slides",
    announcement: "Slide {n} of {total}: {title}",
    dotLabel: "Go to slide {n}: {title}",
    helpTitle: "Keyboard shortcuts",
    helpRows: () => [
      { keys: "Left, Right, Page Up, Page Down, Space", text: "Previous or next slide" },
      { keys: "Home, End", text: "First or last slide" },
      { keys: "1 to 9", text: "Jump to that slide" },
      { keys: "[ and ]", text: "Previous or next group" },
      { keys: "L", text: "Change language" },
      { keys: "F", text: "Full screen" },
      { keys: "?", text: "This list" },
      { keys: "Esc", text: "Close this list" },
    ],
    helpCloseLabel: "Close",
  },
);
const emit = defineEmits<{ longpress: []; language: []; group: [direction: -1 | 1] }>();
const index = defineModel<number>({ default: 0 });

const root = ref<HTMLElement | null>(null);
const helpOpen = ref(false);
const last = computed(() => Math.max(0, props.slides.length - 1));
const current = computed(() => Math.min(Math.max(0, index.value), last.value));

const fill = (template: string, n: number, title: string): string =>
  template.replace("{n}", String(n)).replace("{total}", String(props.slides.length)).replace("{title}", title);

function go(target: number): void {
  const next = Math.min(Math.max(0, target), last.value);
  if (next !== current.value) index.value = next;
}

const swipe = useSwipe(root, {
  canMove: (direction) => (direction === "next" ? current.value < last.value : current.value > 0),
  onCommit: (direction) => {
    go(current.value + (direction === "next" ? 1 : -1));
  },
  onTap: (zone) => {
    if (zone !== "center") go(current.value + (zone === "next" ? 1 : -1));
  },
  onLongPress: () => {
    emit("longpress");
  },
});

const trackStyle = computed(() => ({
  transform: `translateX(calc(${String(-current.value * 100)}% + ${String(swipe.offset.value)}px))`,
}));

/** The slide a key goes to, or undefined when the key means nothing here. */
function keyTarget(key: string, shift: boolean): number | undefined {
  if (key === "ArrowRight" || key === "PageDown" || (key === " " && !shift)) return current.value + 1;
  if (key === "ArrowLeft" || key === "PageUp" || (key === " " && shift)) return current.value - 1;
  if (key === "Home") return 0;
  if (key === "End") return last.value;
  return /^[1-9]$/.test(key) ? Number(key) - 1 : undefined;
}

/** The side effect of a letter or symbol key, or undefined when the key is not one. */
function actionKey(key: string): (() => void) | undefined {
  switch (key) {
    case "?":
      return () => {
        helpOpen.value = !helpOpen.value;
      };
    case "[":
      return () => {
        emit("group", -1);
      };
    case "]":
      return () => {
        emit("group", 1);
      };
    case "l":
    case "L":
      return () => {
        emit("language");
      };
    case "f":
    case "F":
      return toggleFullscreen;
    default:
      return undefined;
  }
}

function toggleFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void root.value?.requestFullscreen?.();
}

function onKey(event: KeyboardEvent): void {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const origin = event.target instanceof Element ? event.target : null;
  // Keys typed in a control inside a slide keep their meaning there; Space on a button or link activates it.
  if (origin?.closest("input, select, textarea, [contenteditable='true']")) return;
  if (event.key === " " && origin?.closest("button, a[href]")) return;
  if (event.key === "Escape") {
    if (!helpOpen.value) return;
    event.preventDefault();
    helpOpen.value = false;
    return;
  }
  const action = actionKey(event.key);
  if (action) {
    event.preventDefault();
    action();
    return;
  }
  const target = keyTarget(event.key, event.shiftKey);
  if (target === undefined) return;
  event.preventDefault();
  go(target);
}

const announced = computed(() => fill(props.announcement, current.value + 1, props.slides[current.value] ?? ""));
</script>

<template>
  <section
    ref="root"
    class="ui-slide-deck"
    :class="{ 'ui-slide-deck--dragging': swipe.dragging.value, 'ui-slide-deck--still': swipe.reducedMotion.value }"
    aria-roledescription="carousel"
    :aria-label="label"
    tabindex="0"
    @keydown="onKey"
  >
    <div class="ui-slide-deck__viewport">
      <div class="ui-slide-deck__track" :style="trackStyle">
        <div
          v-for="(title, i) in slides"
          :key="i"
          class="ui-slide-deck__slide"
          :class="{ 'ui-slide-deck__slide--active': i === current }"
          role="group"
          aria-roledescription="slide"
          :aria-label="fill('{n} of {total}: {title}', i + 1, title)"
          :inert="i !== current ? true : undefined"
        >
          <slot name="slide" :index="i" :title="title" :active="i === current" />
        </div>
      </div>
    </div>
    <div class="ui-slide-deck__bar">
      <button type="button" class="ui-slide-deck__step" :disabled="current === 0" @click="go(current - 1)">
        <span aria-hidden="true">‹</span><span class="ui-sr">{{ previousLabel }}</span>
      </button>
      <nav class="ui-slide-deck__dots" :aria-label="dotsLabel">
        <button
          v-for="(title, i) in slides"
          :key="i"
          type="button"
          class="ui-slide-deck__dot"
          :aria-label="fill(dotLabel, i + 1, title)"
          :aria-current="i === current ? 'true' : undefined"
          @click="go(i)"
        >
          <span class="ui-slide-deck__dot-mark" aria-hidden="true" />
        </button>
      </nav>
      <button type="button" class="ui-slide-deck__step" :disabled="current === last" @click="go(current + 1)">
        <span aria-hidden="true">›</span><span class="ui-sr">{{ nextLabel }}</span>
      </button>
      <div v-if="$slots.toolbar" class="ui-slide-deck__toolbar"><slot name="toolbar" /></div>
    </div>
    <div v-if="helpOpen" class="ui-slide-deck__help" role="group" :aria-label="helpTitle">
      <h2 class="ui-slide-deck__help-title">{{ helpTitle }}</h2>
      <dl class="ui-slide-deck__help-list">
        <template v-for="row in helpRows" :key="row.keys">
          <dt>{{ row.keys }}</dt>
          <dd>{{ row.text }}</dd>
        </template>
      </dl>
      <button type="button" class="ui-slide-deck__help-close" @click="helpOpen = false">{{ helpCloseLabel }}</button>
    </div>
    <p class="ui-sr" aria-live="polite" aria-atomic="true">{{ announced }}</p>
  </section>
</template>
