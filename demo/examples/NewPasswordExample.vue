<script setup lang="ts">
import { ref } from "vue";

import { UiNewPasswordField } from "@evocaslab/ui";

const password = ref("");
const repeat = ref("");
const valid = ref(false);
const phrase = ref("");
const phraseRepeat = ref("");
</script>

<template>
  <form style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent>
    <UiNewPasswordField v-model="password" v-model:repeat="repeat" label="New password" name="new-password" require-digit generate meter @valid="valid = $event" />
    <button type="submit" class="ui-btn" :disabled="!valid">Save the password</button>
  </form>
  <form style="display: grid; gap: 1rem; max-width: 28rem; margin-top: 2rem" @submit.prevent>
    <UiNewPasswordField v-model="phrase" v-model:repeat="phraseRepeat" label="New passphrase" name="new-passphrase" generate generate-kind="passphrase" meter />
  </form>
</template>
