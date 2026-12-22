<script setup lang="ts">
import "./shell/shell.css";
import "./credentials/credentials.css";
import { useShellText } from "./shell/shellText";

/**
 * Says why a sign-in method (passkeys, SSO, e-mail codes) is not ready, in the words of the app: a list of `reasons`
 * such as "The public address is not set" or "The secrets key is missing". Nothing is shown for an empty list. It is a
 * polite status with a text title (not colour alone); the status region stays in the page while the list is empty, so a
 * list that fills later is announced (some screen readers skip a region inserted with its text); the app maps its readiness codes to sentences. `title` replaces
 * "Not ready yet". Texts come from `uiShellConfigKey` (`credReadinessTitle`).
 */
defineProps<{ reasons: readonly string[]; title?: string | undefined }>();
const text = useShellText();
</script>

<template>
  <div role="status">
    <div v-if="reasons.length > 0" class="ui-readiness" data-testid="readiness-notice">
      <p class="ui-readiness__title">{{ title ?? text.credReadinessTitle }}</p>
      <ul class="ui-readiness__list">
        <li v-for="reason in reasons" :key="reason">{{ reason }}</li>
      </ul>
    </div>
  </div>
</template>
