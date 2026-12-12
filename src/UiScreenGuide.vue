<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useId, watch } from "vue";

import "./screenGuide.css";
import { readChoice, writeChoice } from "./browserStorage";
import { safeHref } from "./safeHref";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * The short guide of one screen: a title, a few numbered steps and an optional link to a longer help page (`href` and
 * `link-text`, or the `link` slot for a router link). It shows until the person hides it; then a "Show the guide" button
 * brings it back. The choice is kept per `screen` in this browser (`ui.guide.v1.<screen>`, with `prefix` in
 * front; a blocked storage keeps it for the visit only, never throws) and read on mount, so server rendering shows the
 * guide and hydrates without a mismatch. Focus follows the change: Hide moves it to the
 * show button, the show button moves it to the guide (a labelled region, `tabindex="-1"`). Emits `hide` and `show`.
 * Texts: `guideShow`, `guideHide`, `guideHideLabel` and `guideMore` from `uiShellConfigKey`; the accent is
 * `--ui-guide-accent` (default the brand `--color-primary`).
 */
const props = withDefaults(
  defineProps<{
    screen: string;
    title: string;
    steps?: readonly string[];
    href?: string | undefined;
    linkText?: string | undefined;
    prefix?: string | undefined;
    storage?: Pick<Storage, "getItem" | "setItem"> | undefined;
  }>(),
  { steps: () => [], href: undefined, linkText: undefined, prefix: undefined, storage: undefined },
);
const emit = defineEmits<{ hide: []; show: [] }>();
defineSlots<{ default?: () => unknown; link?: () => unknown }>();

const text = useShellText();
const titleId = useId();
const showButton = ref<HTMLButtonElement | null>(null);
const panel = ref<HTMLElement | null>(null);

const STATES = ["hidden", "shown"] as const;
const key = computed(() => `ui.guide.v1.${props.screen}`);
const options = computed(() => ({ prefix: props.prefix ?? "", ...(props.storage === undefined ? {} : { storage: props.storage }) }));
const read = (): boolean => readChoice(key.value, STATES, { ...options.value, fallback: "shown" }) === "hidden";

// Storage exists only in the browser: the first render (server and hydration alike) shows the guide, and the stored
// choice is read on mount, before the first paint, so a server-rendered page never mismatches on hydration.
const hidden = ref(false);
onMounted(() => (hidden.value = read()));
// One guide component reused across screens (a layout slot) reads the choice of the new screen.
watch(key, () => (hidden.value = read()));

const hideLabel = computed(() => fmt(text.guideHideLabel, { n: props.title }));

async function hide(): Promise<void> {
  hidden.value = true;
  writeChoice(key.value, "hidden", options.value);
  emit("hide");
  await nextTick();
  showButton.value?.focus();
}

async function show(): Promise<void> {
  hidden.value = false;
  writeChoice(key.value, "shown", options.value);
  emit("show");
  await nextTick();
  panel.value?.focus();
}
</script>

<template>
  <div class="ui-guide" :data-guide="screen">
    <button v-if="hidden" ref="showButton" type="button" class="ui-guide__show" @click="show">{{ text.guideShow }}</button>
    <section v-else ref="panel" class="ui-guide__panel" tabindex="-1" :aria-labelledby="titleId">
      <div class="ui-guide__head">
        <strong :id="titleId" class="ui-guide__title">{{ title }}</strong>
        <button type="button" class="ui-guide__hide" :aria-label="hideLabel" @click="hide">{{ text.guideHide }}</button>
      </div>
      <ol v-if="steps.length > 0" class="ui-guide__steps">
        <li v-for="(step, index) in steps" :key="index">{{ step }}</li>
      </ol>
      <slot />
      <p v-if="$slots.link !== undefined || href !== undefined" class="ui-guide__more">
        <slot name="link">
          <a :href="href === undefined ? undefined : safeHref(href)">{{ linkText ?? text.guideMore }}</a>
        </slot>
      </p>
    </section>
  </div>
</template>
