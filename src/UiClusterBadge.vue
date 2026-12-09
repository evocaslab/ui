<script setup lang="ts">
import { computed } from "vue";

import "./contextActions.css";
import { uiPlural } from "./locale/plural";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * A map cluster badge: the number only ("99+" above 99), never a sentence. The sentence is the tooltip and the
 * accessible name, with the plural form of `locale` (default the page language; shell text `clusterBadge`, a
 * `|`-separated list of forms). It is a button (emits `click`, for example to zoom in); `disabled` dims it and stops
 * the click. At least 44 px square; the colours are the page's own inverted (`--ui-cluster-bg`, `--ui-cluster-fg`,
 * `--ui-cluster-ring`), so they hold on a dark and a light map.
 */
const props = withDefaults(defineProps<{ count: number; locale?: string | undefined; disabled?: boolean }>(), {
  locale: undefined,
  disabled: false,
});
const emit = defineEmits<{ click: [] }>();
const text = useShellText();
const shown = computed(() => (props.count > 99 ? "99+" : String(props.count)));
const sentence = computed(() => {
  const forms = text.clusterBadge.split("|").map((form) => form.trim());
  const lang = props.locale ?? (typeof document === "undefined" ? "en" : document.documentElement.lang || "en");
  const phrase = fmt(uiPlural(props.count, forms, lang), { n: props.count });
  // The visible "99+" must be part of the name (WCAG 2.5.3, label in name).
  return props.count > 99 ? `99+: ${phrase}` : phrase;
});
</script>

<template>
  <button
    type="button"
    class="ui-cluster"
    :disabled="disabled"
    :aria-label="sentence"
    :title="sentence"
    @click="emit('click')"
  >
    <span class="ui-cluster__n" aria-hidden="true">{{ shown }}</span>
  </button>
</template>
