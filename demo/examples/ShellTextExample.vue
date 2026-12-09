<script setup lang="ts">
import { provide } from "vue";

import { DEFAULT_SHELL_TEXT, UiUpdatePrompt, uiShellConfigKey, useShellText } from "@evocaslab/ui";

// An app provides its translations once, at the root: `app.provide(uiShellConfigKey, ...)`. Here a child scope does it.
provide(uiShellConfigKey, { text: { updateAvailable: "Доступна нова версія.", reload: "Оновити" } });
const text = useShellText();
</script>

<template>
  <p>Default: {{ DEFAULT_SHELL_TEXT.reload }}; this component, outside the provider's subtree: {{ text.reload }}</p>
  <UiUpdatePrompt available />
</template>
