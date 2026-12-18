<script setup lang="ts">
import { provide } from "vue";

import { DEFAULT_SHELL_TEXT, SHELL_TEXT_UK, UiUpdatePrompt, uiShellConfigKey, useShellText } from "@evocaslab/ui";

// An app provides its translations once, at the root: `app.provide(uiShellConfigKey, ...)`. Here a child scope does it.
provide(uiShellConfigKey, { text: { updateAvailable: "Доступна нова версія.", reload: "Оновити" } });
const text = useShellText();
</script>

<template>
  <p>Default: {{ DEFAULT_SHELL_TEXT.reload }}; this component, outside the provider's subtree: {{ text.reload }}</p>
  <UiUpdatePrompt available />
  <!-- The shipped Ukrainian set, whole: `app.provide(uiShellConfigKey, { text: SHELL_TEXT_UK })`. -->
  <p lang="uk">{{ SHELL_TEXT_UK.changePasswordTitle }} · {{ SHELL_TEXT_UK.showPassword }} · {{ SHELL_TEXT_UK.signOut }}</p>
</template>
