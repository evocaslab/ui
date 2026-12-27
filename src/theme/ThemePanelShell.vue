<script setup lang="ts">
import { ref, useId, watch } from "vue";

import "./themePanel.css";
import ThemePanelState from "./ThemePanelState.vue";
import UiCollapsible from "../UiCollapsible.vue";

/**
 * Internal: the named region of the theme panel. Plain: a title with the `actions` slot beside it, over the default slot.
 * `collapsible`: one closed row that names the current choice, over the same content; whether it is open is remembered
 * in this tab until it closes. Used by `UiThemePanel`; not exported.
 */
const props = defineProps<{ title: string; state: string; dots: readonly string[]; collapsible: boolean; storageName: string }>();

const titleId = useId();
const key = `${props.storageName}.open`;

function remembered(): boolean {
  try {
    return globalThis.sessionStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
const open = ref(props.collapsible && remembered());
watch(open, (value) => {
  try {
    globalThis.sessionStorage.setItem(key, value ? "1" : "0");
  } catch {
    // No storage: the section starts closed next time.
  }
});
</script>

<template>
  <section class="ui-theme-panel" :aria-label="collapsible ? title : undefined" :aria-labelledby="collapsible ? undefined : titleId">
    <UiCollapsible v-if="collapsible" v-model="open" class="ui-theme-panel__fold" :heading-level="2">
      <template #title><ThemePanelState :title="title" :state="state" :dots="dots" /></template>
      <div class="ui-theme-panel__all"><slot /></div>
    </UiCollapsible>
    <template v-else>
      <header class="ui-theme-panel__head">
        <h2 :id="titleId" class="ui-theme-panel__title">{{ title }}</h2>
        <slot name="actions" />
      </header>
      <slot />
    </template>
  </section>
</template>
