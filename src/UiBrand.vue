<script setup lang="ts">
import { computed, inject } from "vue";

import { vSaid } from "./shell/announce";
import { uiBrandKitKey } from "./brandKit";
import "./shell/shell.css";
import { useShellText } from "./shell/shellText";
import UiLogoLoader from "./UiLogoLoader.vue";

/**
 * The app's brand mark for the header or the menu: the `logo` slot (an SVG or image, decorative), the `name`, and an
 * optional `tagline` (a short line after the name, which wraps when there is no room, hidden visually when collapsed) and an optional `env` badge ("staging", "dev") that is text, not colour alone. `collapsed` shows the logo only (icon rail);
 * the name and the environment stay for assistive tech. The `name` slot draws the name itself (a wordmark in the brand
 * font); it keeps the same place and hiding. `busy` wraps the logo in `UiLogoLoader`, so the mark itself tells the app is
 * working. An app whose own mark already shows that sets `loader` to false: `busy` then only sets `aria-busy` on the
 * lockup, and nothing is announced. `wordmark` is for a wide logo that already spells the name (a white-label mark): only
 * the logo shows, `logoSize` high and never wider than `--ui-brand-wordmark-max` (12rem); the name and tagline stay as the
 * text alternative for assistive tech, the environment badge stays visible. A collapsed wordmark is scaled into the
 * 2rem square of the icon rail. While busy a wordmark pulses instead of getting the loader's ring, and the busy text is
 * announced. Wrap it in your own link to the home page.
 * Without a `logo` slot it draws the app's Brandforge mark (the lockup for `wordmark`), provided once with
 * `uiBrandKitKey`; a dark file, where the kit has one, is shown in the dark theme (`data-theme` on `<html>`, else the
 * system's). A lockup without a dark file gives way to the mark there.
 * The logo is decorative unless `logoLabel` names what it shows (a status mark): then it is an image with that name.
 * `logoSize` is the side of the logo's square (the height of a wordmark); an `svg`, `img` or `<picture>` in the slot
 * fills it. `stacked` puts the tagline under the name. An app whose mark animates on its own sets `loader` to false.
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
    logoLabel?: string | undefined;
    stacked?: boolean;
  }>(),
  { env: undefined, tagline: undefined, collapsed: false, busy: false, loader: true, logoSize: "2rem", wordmark: false, logoLabel: undefined, stacked: false },
);
const text = useShellText();
const hidden = computed(() => props.collapsed || props.wordmark);

const kit = inject(uiBrandKitKey, {});
const art = computed(() => {
  const wide = props.wordmark && !props.collapsed && kit.lockup !== undefined;
  const light = wide ? kit.lockup : kit.mark;
  // A lockup without a dark file can vanish on a dark page: the mark stands in for it there.
  const dark = wide ? (kit.lockupDark ?? kit.markDark ?? kit.mark) : kit.markDark;
  if (light === undefined) return [];
  if (dark === undefined) return [{ src: light, theme: "any" }];
  return [{ src: light, theme: "light" }, { src: dark, theme: "dark" }];
});
</script>

<template>
  <div
    class="ui-brand"
    :class="{ 'ui-brand--collapsed': collapsed, 'ui-brand--wordmark': wordmark, 'ui-brand--stacked': stacked && !hidden }"
    :aria-busy="busy && !loader ? 'true' : undefined"
  >
    <UiLogoLoader v-if="busy && loader && !wordmark" :label="text.busy" :size="logoSize">
      <slot name="logo"><img v-for="one in art" :key="one.theme" :src="one.src" :class="`ui-brand__art--${one.theme}`" alt="" /></slot>
    </UiLogoLoader>
    <span
      v-else
      class="ui-brand__logo"
      :class="{ 'ui-brand__logo--busy': busy && loader }"
      :style="wordmark ? { height: logoSize } : { '--ui-brand-logo-size': logoSize }"
      :role="logoLabel === undefined ? undefined : 'img'"
      :aria-label="logoLabel"
      :aria-hidden="logoLabel === undefined ? 'true' : undefined"
    ><slot name="logo"><img v-for="one in art" :key="one.theme" :src="one.src" :class="`ui-brand__art--${one.theme}`" alt="" /></slot></span>
    <span v-if="busy && loader && wordmark" class="ui-sr" v-said role="status" aria-live="off">{{ text.busy }}</span>
    <span class="ui-brand__text">
      <span class="ui-brand__name" :class="{ 'ui-sr': hidden }"><slot name="name">{{ name }}</slot></span>
      <span v-if="tagline !== undefined" class="ui-brand__tagline" :class="{ 'ui-sr': hidden }">{{ tagline }}</span>
    </span>
    <span v-if="env !== undefined" class="ui-brand__env" :class="{ 'ui-sr': collapsed }">{{ env }}</span>
  </div>
</template>
