<script setup lang="ts">
import { computed, inject } from "vue";

import "./icon.css";
import { uiIconSetKey } from "./icons";

/**
 * One outline icon of the app's own set (24 by 24 grid): give the SVG `path`, or a `name` of the set provided once with
 * `app.provide(uiIconSetKey, { copy: "M8 8h12v12H8z" })`. It draws in the text colour, `size` wide and high, with
 * `stroke` units of line on the 24 grid. Decorative by default (hidden from assistive tech: the text or the control's
 * name beside it says what it means); `label` makes it an image with that name. An unknown name draws an empty box of
 * the same size. For the kit's own meanings (`save`, `delete`, ...) use `useUiIcons`.
 */
const props = withDefaults(
  defineProps<{ path?: string | undefined; name?: string | undefined; size?: string; stroke?: number; label?: string | undefined }>(),
  { path: undefined, name: undefined, size: "1.25rem", stroke: 2, label: undefined },
);

const set = inject(uiIconSetKey, {});
const d = computed(() => props.path ?? (props.name !== undefined && Object.hasOwn(set, props.name) ? set[props.name] : undefined));
</script>

<template>
  <svg
    class="ui-icon"
    viewBox="0 0 24 24"
    :width="size"
    :height="size"
    fill="none"
    stroke="currentColor"
    :stroke-width="stroke"
    stroke-linecap="round"
    stroke-linejoin="round"
    focusable="false"
    :role="label === undefined ? undefined : 'img'"
    :aria-label="label"
    :aria-hidden="label === undefined ? 'true' : undefined"
  ><path :d="d" /></svg>
</template>
