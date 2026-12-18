<script setup lang="ts">
import { computed } from "vue";

import "./shell/shell.css";
import { useShellText } from "./shell/shellText";
import UiLogoLoader from "./UiLogoLoader.vue";

/**
 * The app's brand mark for the header or the menu: the `logo` slot (an SVG or image, decorative), the `name`, and an
 * optional `tagline` (a short line after the name, hidden visually when collapsed) and an optional `env` badge ("staging", "dev") that is text, not colour alone. `collapsed` shows the logo only (icon rail);
 * the name and the environment stay for assistive tech. The `name` slot draws the name itself (a wordmark in the brand
 * font); it keeps the same place and hiding. `busy` wraps the logo in `UiLogoLoader`, so the mark itself tells the app is
 * working. An app whose own mark already shows that sets `loader` to false: `busy` then only sets `aria-busy` on the
 * lockup, and nothing is announced. `wordmark` is for a wide logo that already spells the name (a white-label mark): only
 * the logo shows, `logoSize` high and never wider than `--ui-brand-wordmark-max` (12rem); the name and tagline stay as the
 * text alternative for assistive tech, the environment badge stays visible. A collapsed wordmark is scaled into the
 * 2rem square of the icon rail. While busy a wordmark pulses instead of getting the loader's ring, and the busy text is
 * announced. Wrap it in your own link to the home page.
 */
const props = withDefaults(
  defineProps<{
    name: string;
    env?: string | undefined;
    tagline?: string | undefined;
    collapsed?: boolean;
    busy?: boolean;
    loader?: boolean;
    logoSize?: string;
    wordmark?: boolean;
  }>(),
  { env: undefined, tagline: undefined, collapsed: false, busy: false, loader: true, logoSize: "2rem", wordmark: false },
);
const text = useShellText();
const hidden = computed(() => props.collapsed || props.wordmark);
</script>

<template>
  <div
    class="ui-brand"
    :class="{ 'ui-brand--collapsed': collapsed, 'ui-brand--wordmark': wordmark }"
    :aria-busy="busy && !loader ? 'true' : undefined"
  >
    <UiLogoLoader v-if="busy && loader && !wordmark" :label="text.busy" :size="logoSize"><slot name="logo" /></UiLogoLoader>
    <span
      v-else
      class="ui-brand__logo"
      :class="{ 'ui-brand__logo--busy': busy && loader }"
      :style="wordmark ? { height: logoSize } : undefined"
      aria-hidden="true"
    ><slot name="logo" /></span>
    <span v-if="busy && loader && wordmark" class="ui-sr" role="status">{{ text.busy }}</span>
    <span class="ui-brand__name" :class="{ 'ui-sr': hidden }"><slot name="name">{{ name }}</slot></span>
    <span v-if="tagline !== undefined" class="ui-brand__tagline" :class="{ 'ui-sr': hidden }">{{ tagline }}</span>
    <span v-if="env !== undefined" class="ui-brand__env" :class="{ 'ui-sr': collapsed }">{{ env }}</span>
  </div>
</template>
