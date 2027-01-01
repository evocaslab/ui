<script setup lang="ts">
import { computed } from "vue";

import "./forms/entity.css";
import { inkOn } from "./forms/entity";
import { normalizeHex } from "./forms/colorField";
import UiIcon from "./UiIcon.vue";

/**
 * The small mark of an entity in lists, menus and headings: its icon on its colour, else the first letter of `name`.
 * The text on the colour is black or white, whichever reads better, and a ring in the text colour keeps the edge visible
 * in both themes. Decorative by default (the name beside it says which entity it is, so colour never stands alone);
 * `label` makes it an image with that name.
 */
const props = withDefaults(
  defineProps<{ name?: string; path?: string | undefined; color?: string; size?: string; label?: string | undefined }>(),
  { name: "", path: undefined, color: "", size: "1.5rem", label: undefined },
);

const letter = computed(() => Array.from(props.name.trim())[0]?.toLocaleUpperCase() ?? "");
const paint = computed(() => {
  const color = normalizeHex(props.color);
  return color === null ? {} : { background: color, color: inkOn(color) };
});
</script>

<template>
  <span
    class="ui-mark"
    :style="{ ...paint, '--ui-mark-size': size }"
    :role="label === undefined ? undefined : 'img'"
    :aria-label="label"
    :aria-hidden="label === undefined ? 'true' : undefined"
  >
    <UiIcon v-if="path" :path="path" size="66%" />
    <span v-else aria-hidden="true">{{ letter }}</span>
  </span>
</template>
