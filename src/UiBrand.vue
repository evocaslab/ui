<script setup lang="ts">
import "./shell/shell.css";
import { useShellText } from "./shell/shellText";
import UiLogoLoader from "./UiLogoLoader.vue";

/**
 * The app's brand mark for the header or the menu: the `logo` slot (an SVG or image, decorative), the `name`, and an
 * optional `tagline` (a short line after the name, hidden visually when collapsed) and an optional `env` badge ("staging", "dev") that is text, not colour alone. `collapsed` shows the logo only (icon rail);
 * the name and the environment stay for assistive tech. `busy` wraps the logo in `UiLogoLoader`, so the mark itself
 * tells the app is working. Wrap it in your own link to the home page.
 */
withDefaults(defineProps<{ name: string; env?: string | undefined; tagline?: string | undefined; collapsed?: boolean; busy?: boolean; logoSize?: string }>(), {
  env: undefined,
  tagline: undefined,
  collapsed: false,
  busy: false,
  logoSize: "2rem",
});
const text = useShellText();
</script>

<template>
  <div class="ui-brand" :class="{ 'ui-brand--collapsed': collapsed }">
    <UiLogoLoader v-if="busy" :label="text.busy" :size="logoSize"><slot name="logo" /></UiLogoLoader>
    <span v-else class="ui-brand__logo" aria-hidden="true"><slot name="logo" /></span>
    <span class="ui-brand__name" :class="{ 'ui-sr': collapsed }">{{ name }}</span>
    <span v-if="tagline !== undefined" class="ui-brand__tagline" :class="{ 'ui-sr': collapsed }">{{ tagline }}</span>
    <span v-if="env !== undefined" class="ui-brand__env" :class="{ 'ui-sr': collapsed }">{{ env }}</span>
  </div>
</template>
