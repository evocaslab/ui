<script setup lang="ts">
import { UI_ICONS, type UiIconName, UiActionButton, UiIconButton, useUiIcons } from "@evocaslab/ui";

const names = Object.keys(UI_ICONS) as UiIconName[];
// The same lookup the kit's components use: it honours what `app.provide(uiIconsKey, …)` overrides.
const icon = useUiIcons();
</script>

<template>
  <div style="display: grid; gap: 1rem">
    <div style="display: flex; flex-wrap: wrap; gap: 0.5rem">
      <UiActionButton icon="save" variant="primary">Save</UiActionButton>
      <UiActionButton icon="add">Add</UiActionButton>
      <UiActionButton icon="delete" variant="danger">Delete</UiActionButton>
      <UiIconButton icon="edit" name="Edit entry 1" tip="Edit" />
      <UiIconButton icon="download" name="Download entry 1" tip="Download" />
    </div>
    <ul style="display: grid; grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr)); gap: 0.5rem; margin: 0; padding: 0; list-style: none">
      <li v-for="name in names" :key="name" style="display: flex; align-items: center; gap: 0.5rem; min-width: 0">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false"><path :d="icon(name)" /></svg>
        <code>{{ name }}</code>
      </li>
    </ul>
  </div>
</template>
