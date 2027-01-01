<script setup lang="ts">
import { computed, ref, watch } from "vue";

import "./forms/entity.css";
import { emojiOf, fileIdOf, inkOn } from "./forms/entity";
import type { IconOption } from "./forms/entity";
import { normalizeHex } from "./forms/colorField";
import UiIcon from "./UiIcon.vue";

/**
 * The small mark of an entity in lists, menus and headings: its icon on its colour, else the first letter of `name`.
 * `icon` is the stored value: `emoji:<one emoji>`, or the value of one of `icons` (pass the same list as to
 * `UiIconField`); `file:<id>` is the
 * picture at `fileUrl(id)`. Any other value (an unknown name, no URL yet, a picture that fails to load) shows the letter. `path` is an app's own SVG path and
 * wins over `icon`.
 * The text on the colour is black or white, whichever reads better, and a ring in the text colour keeps the edge visible
 * in both themes. Decorative by default (the name beside it says which entity it is, so colour never stands alone);
 * `label` makes it an image with that name.
 */
const props = withDefaults(
  defineProps<{ name?: string; icon?: string; icons?: readonly IconOption[]; path?: string | undefined; fileUrl?: ((id: string) => string | undefined) | undefined; color?: string; size?: string; label?: string | undefined }>(),
  { name: "", icon: "", icons: () => [], path: undefined, fileUrl: undefined, color: "", size: "1.5rem", label: undefined },
);

const emoji = computed(() => (props.path ? undefined : emojiOf(props.icon)));
const shape = computed(() => props.path ?? props.icons.find((option) => option.value === props.icon)?.path);

const picture = computed(() => {
  const id = props.path ? undefined : fileIdOf(props.icon);
  return id === undefined ? undefined : props.fileUrl?.(id) || undefined;
});
const failed = ref(false);
watch(picture, () => {
  failed.value = false;
});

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
    <UiIcon v-if="shape" :path="shape" size="66%" />
    <img v-else-if="picture && !failed" class="ui-mark__picture" :src="picture" alt="" @error="failed = true" />
    <span v-else-if="emoji" aria-hidden="true">{{ emoji }}</span>
    <span v-else aria-hidden="true">{{ letter }}</span>
  </span>
</template>
