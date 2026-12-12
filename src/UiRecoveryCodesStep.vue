<script setup lang="ts">
import { onMounted, useTemplateRef } from "vue";

import "./shell/shell.css";
import "./signIn/signIn.css";
import { useShellText } from "./shell/shellText";
import UiRecoveryCodes from "./UiRecoveryCodes.vue";

/**
 * The step that shows recovery codes once: a card with a heading (focused when it appears), the sentence that says why,
 * `UiRecoveryCodes` and the button that says they are kept (`done`). `level` is the heading's level: `h1` on a page of
 * its own, `h2` inside a page that has one. `filename` names the downloaded file.
 */
withDefaults(defineProps<{ codes: readonly string[]; level?: "h1" | "h2"; filename?: string | undefined }>(), { level: "h1", filename: undefined });
const emit = defineEmits<{ done: [] }>();
const text = useShellText();
const heading = useTemplateRef<HTMLElement>("heading");

onMounted(() => {
  heading.value?.focus();
});
</script>

<template>
  <v-card class="mx-auto" max-width="460">
    <v-card-text>
      <component :is="level" ref="heading" tabindex="-1" class="ui-signin__heading">{{ text.codesTitle }}</component>
      <p class="ui-signin__note">{{ text.codesIntro }}</p>
      <UiRecoveryCodes :codes="codes" :title="text.recoveryCodesList" v-bind="filename === undefined ? {} : { filename }" />
    </v-card-text>
    <v-card-actions class="justify-end">
      <v-btn color="primary" variant="flat" data-testid="codes-done" @click="emit('done')">{{ text.codesDone }}</v-btn>
    </v-card-actions>
  </v-card>
</template>
