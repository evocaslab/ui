<script setup lang="ts">
import { provideUiText, UI_TEXT_UK, UiChipFilter, UiListPager } from "@evocaslab/ui";
import { ref } from "vue";

// An app does this once, at its root: `provideUiText(UI_TEXT_UK, app)`. A getter follows the language as it changes.
const ukrainian = ref(true);
provideUiText(() => (ukrainian.value ? UI_TEXT_UK : {}));
const page = ref(1);
const size = ref(10);
</script>

<template>
  <label><input v-model="ukrainian" type="checkbox" /> Українська</label>
  <div :lang="ukrainian ? 'uk' : 'en'">
    <UiChipFilter label="Vue" :groups="[{ id: 'web', label: 'Web' }]" :items="[{ id: 'vue', label: 'Vue', group: 'web' }]" />
    <UiListPager v-model:page="page" v-model:size="size" :total="30" :sizes="[10, 25]" />
  </div>
</template>
