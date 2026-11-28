<script setup lang="ts">
import "./shell/shell.css";

import { useShellText } from "./shell/shellText";

/**
 * One error message pinned to the bottom of the screen. It stays until it is closed: a timed message can vanish before a
 * screen reader or a slow reader gets to it. `v-model` is the message; an empty string hides it, and the Close button (at
 * least 44 px) sets it back to `""`. It is an `alert`, so it is announced at once. Customize with `--ui-snack-bg` and
 * `--ui-snack-fg`. For messages that may expire use the toast host instead.
 */
const message = defineModel<string>({ default: "" });
const text = useShellText();
</script>

<template>
  <div v-if="message !== ''" class="ui-snack" role="alert">
    <span class="ui-snack__text">{{ message }}</span>
    <button type="button" class="ui-snack__close" @click="message = ''">{{ text.close }}</button>
  </div>
</template>
