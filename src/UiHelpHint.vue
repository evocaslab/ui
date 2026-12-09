<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from "vue";

import "./helpHint.css";
import type { HelpMedia } from "./helpMedia";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

const INFO_ICON =
  "M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z";

const PAUSE_ICON = "M6 19h4V5H6zm8-14v14h4V5z";
const PLAY_ICON = "M8 5v14l11-7z";

/**
 * A small info button next to a filter, sort or field label that shows a short description of it (a "toggletip"). The
 * description opens on hover and on keyboard focus (desktop) and on a tap or click (phone, and pinned on desktop); a
 * second tap, Escape, or a tap elsewhere closes it. The button is named "About <about>" (shell text `helpAbout`; `label`
 * overrides the whole name, `help` is the name without `about`) and the description is its `aria-describedby`, so a
 * screen reader reads it with the button even while the bubble is closed. Escape is taken only while the bubble is open,
 * so a closed hint never steals it from a parent dialog. The bubble sits in the top layer (`popover="manual"` where the
 * browser has it) at the button's coordinates, so a scrolling panel or table never clips it and opening it never moves
 * the layout; it flips to the other side when it would leave the window. The button is 24 px (44 px hit area on a touch
 * screen) and one tab stop. The text is the `text` prop or the `content` slot; the `icon` slot swaps the "i" icon.
 * List definitions take a `help` string on filters, quick filters, columns and named sorts and render this hint.
 * `media` (optional) adds a picture above the text: a short muted clip (`src`) or a still (`poster` alone), with a
 * required `description` shown as text, so the picture is never the only explanation (without a description no media is
 * shown). Nothing is loaded before the first open. The clip never has sound; under `prefers-reduced-motion`, or when it
 * fails to load, the still poster shows instead. A clip over 5 s (or of unknown length) loops and has a pause button
 * (shell texts `helpPause`, `helpPlay`), the next Tab stop after the info button; a shorter one plays once. With media
 * the bubble is a `group`, not a tooltip, and the button has `aria-expanded`; Escape returns focus to the button.
 */
const props = withDefaults(defineProps<{ text?: string; about?: string; label?: string; placement?: "bottom" | "top"; media?: HelpMedia | undefined }>(), {
  text: "",
  about: "",
  label: "",
  placement: "bottom",
  media: undefined,
});
defineSlots<{ content?: () => unknown; icon?: () => unknown }>();

const shell = useShellText();
const id = useId();
const button = ref<HTMLButtonElement | null>(null);
const bubble = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);
const hovered = ref(false);
const focused = ref(false);
const pinned = ref(false);
/** After a close by Escape or a second tap: hover and focus do not reopen until the pointer or focus leaves. */
const quiet = ref(false);
const side = ref<"bottom" | "top">(props.placement);
const open = computed(() => pinned.value || (!quiet.value && (hovered.value || focused.value)));
const name = computed(() => {
  if (props.label !== "") return props.label;
  return props.about === "" ? shell.help : fmt(shell.helpAbout, { n: props.about });
});

const GAP = 6;
const EDGE = 8;

// A clip longer than this loops and gets a pause button (WCAG 2.2.2); a shorter one plays once and stops.
const SHORT_SECONDS = 5;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const textId = `${id}-text`;
const video = ref<HTMLVideoElement | null>(null);
/** Set by the first open: until then no media element exists, so nothing is downloaded. */
const loaded = ref(false);
const reduced = ref(false);
const broken = ref(false);
const long = ref(false);
/** The browser refused to start the clip: offer the button whatever its length. */
const blocked = ref(false);
const playing = ref(false);
/** Paused by the viewer: a reopen does not start it again. */
const stopped = ref(false);

const shown = computed(() => (props.media !== undefined && props.media.description.trim() !== "" ? props.media : undefined));
const clip = computed(() => (shown.value?.src ?? "") !== "" && !reduced.value && !broken.value);

const motionQuery = typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(REDUCED_MOTION) : null;
function readMotion(): void {
  reduced.value = typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION).matches;
}

async function playClip(): Promise<void> {
  const el = video.value;
  if (el === null || stopped.value || !open.value) return;
  el.muted = true;
  try {
    await el.play();
  } catch {
    // Closing before the clip starts also rejects: only an open hint was really refused.
    if (open.value) blocked.value = true;
  }
}

function toggleClip(): void {
  stopped.value = playing.value;
  if (stopped.value) video.value?.pause();
  else void playClip();
}

function onDuration(): void {
  const seconds = video.value?.duration ?? Number.NaN;
  // Unknown (NaN, or Infinity for a recording without a length) counts as long.
  long.value = !(seconds <= SHORT_SECONDS);
}

function onVolume(): void {
  if (video.value !== null && !video.value.muted) video.value.muted = true;
}

watch(video, () => void playClip(), { flush: "post" });
watch(
  () => props.media?.src,
  () => {
    broken.value = false;
    long.value = false;
    blocked.value = false;
    playing.value = false;
    stopped.value = false;
  },
);

function place(): void {
  const trigger = button.value;
  const tip = bubble.value;
  if (trigger === null || tip === null) return;
  const rect = trigger.getBoundingClientRect();
  const width = tip.offsetWidth;
  const height = tip.offsetHeight;
  const below = rect.bottom + GAP;
  const above = rect.top - GAP - height;
  let next = props.placement;
  if (next === "bottom" && below + height > window.innerHeight && above >= 0) next = "top";
  else if (next === "top" && above < 0) next = "bottom";
  side.value = next;
  const left = Math.max(EDGE, Math.min(rect.left, window.innerWidth - width - EDGE));
  tip.style.left = `${String(left)}px`;
  tip.style.top = `${String(next === "top" ? above : below)}px`;
}

function supportsPopover(el: HTMLElement): boolean {
  return typeof el.showPopover === "function";
}

let listening = false;
function listen(on: boolean): void {
  if (on === listening) return;
  listening = on;
  if (on) {
    window.addEventListener("keydown", onEscape, true);
    window.addEventListener("pointerdown", onOutside, true);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    motionQuery?.addEventListener?.("change", readMotion);
  } else {
    motionQuery?.removeEventListener?.("change", readMotion);
    window.removeEventListener("keydown", onEscape, true);
    window.removeEventListener("pointerdown", onOutside, true);
    window.removeEventListener("scroll", place, true);
    window.removeEventListener("resize", place);
  }
}

async function sync(): Promise<void> {
  const tip = bubble.value;
  listen(open.value);
  if (tip === null) return;
  if (open.value) {
    if (shown.value !== undefined) {
      readMotion();
      loaded.value = true;
    }
    tip.hidden = false;
    if (supportsPopover(tip) && !tip.matches(":popover-open")) tip.showPopover();
    await nextTick();
    place();
    await playClip();
  } else {
    video.value?.pause();
    if (supportsPopover(tip) && tip.matches(":popover-open")) tip.hidePopover();
    tip.hidden = true;
  }
}

function update(change: () => void): void {
  const before = open.value;
  change();
  if (open.value !== before) void sync();
}

function close(): void {
  // Focus inside the bubble (the pause button) would be lost when it hides: give it back to the info button.
  if (bubble.value?.contains(document.activeElement) === true) button.value?.focus();
  update(() => {
    pinned.value = false;
    quiet.value = true;
  });
}

// Window, capture phase, and only while open: it runs before a dialog's own Escape handler and stops the event, so
// the first Escape closes the bubble and the next one reaches the dialog.
function onEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  close();
}

function onOutside(event: PointerEvent): void {
  if (event.target instanceof Node && root.value?.contains(event.target) === true) return;
  update(() => {
    pinned.value = false;
    hovered.value = false;
    focused.value = false;
  });
}

// A tap focuses the button (which opens it) and then clicks: so a click pins an open bubble and only a pinned one closes.
function onClick(): void {
  if (pinned.value) close();
  else
    update(() => {
      quiet.value = false;
      pinned.value = true;
    });
}

function onEnter(): void {
  update(() => (hovered.value = true));
}
function onLeave(): void {
  update(() => {
    hovered.value = false;
    if (!focused.value) quiet.value = false;
  });
}
function onFocus(): void {
  update(() => (focused.value = true));
}
function onBlur(event: FocusEvent): void {
  // Moving between the info button and the bubble's own controls is not leaving.
  if (event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget) === true) return;
  update(() => {
    focused.value = false;
    pinned.value = false;
    if (!hovered.value) quiet.value = false;
  });
}

onBeforeUnmount(() => listen(false));
</script>

<template>
  <span ref="root" class="ui-help" @mouseenter="onEnter" @mouseleave="onLeave" @focusin="onFocus" @focusout="onBlur">
    <button
      ref="button"
      type="button"
      class="ui-help__btn"
      :aria-label="name"
      :aria-describedby="shown ? textId : id"
      :aria-expanded="shown ? open : undefined"
      :aria-controls="shown ? id : undefined"
      data-help-hint
      @click.stop="onClick"
    >
      <slot name="icon"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="INFO_ICON" /></svg></slot>
    </button>
    <span
      :id="id"
      ref="bubble"
      class="ui-help__bubble"
      :class="[`ui-help__bubble--${side}`, { 'ui-help__bubble--media': shown }]"
      :role="shown ? 'group' : 'tooltip'"
      :aria-label="shown ? name : undefined"
      popover="manual"
      hidden
    >
      <template v-if="shown">
        <!-- mousedown is prevented so a press here never blurs the info button (and closes the hint) in Safari -->
        <span v-if="loaded" class="ui-help__media" @mousedown.prevent @click.stop>
          <video
            v-if="clip"
            :key="shown.src"
            ref="video"
            class="ui-help__clip"
            :src="shown.src"
            :poster="shown.poster"
            :loop="long"
            muted
            playsinline
            disablepictureinpicture
            preload="auto"
            aria-hidden="true"
            @loadedmetadata="onDuration"
            @durationchange="onDuration"
            @volumechange="onVolume"
            @play="playing = true"
            @pause="playing = false"
            @error="broken = true"
          />
          <img v-else class="ui-help__clip" :src="shown.poster" alt="" />
          <button v-if="clip && (long || blocked)" type="button" class="ui-help__play" :aria-label="playing ? shell.helpPause : shell.helpPlay" @click.stop="toggleClip">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="playing ? PAUSE_ICON : PLAY_ICON" /></svg>
          </button>
        </span>
        <span :id="textId" class="ui-help__text">
          <slot name="content">{{ text }}</slot>
          <span class="ui-help__description">{{ shown.description }}</span>
        </span>
      </template>
      <slot v-else name="content">{{ text }}</slot>
    </span>
  </span>
</template>
