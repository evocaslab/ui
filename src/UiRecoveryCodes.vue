<script setup lang="ts">
import { ref } from "vue";

import "./shell/shell.css";
import { recoveryCodesFile } from "./forms/recoveryCodes";
import { copyText } from "./shell/clipboard";
import { useShellText } from "./shell/shellText";

/**
 * One-time recovery codes: the list, "Copy the codes" and "Download the codes" (a text file). They are shown once, so
 * both ways out are real buttons (at least 44 px) with a polite status, and the codes are selectable by hand as the
 * last resort. `title` heads the downloaded file; `filename` defaults to `recovery-codes.txt`.
 */
const props = withDefaults(defineProps<{ codes: readonly string[]; title?: string | undefined; filename?: string }>(), { title: undefined, filename: "recovery-codes.txt" });
const emit = defineEmits<{ copied: []; downloaded: [] }>();
const text = useShellText();
const status = ref("");
const copyFailed = ref(false);

async function copy(): Promise<void> {
  const ok = await copyText(props.codes.join("\n"));
  copyFailed.value = !ok;
  status.value = ok ? text.copied : text.copyFailed;
  if (ok) emit("copied");
}

function download(): void {
  const blob = new Blob([recoveryCodesFile(props.codes, props.title ?? text.recoveryCodesList)], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = props.filename;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  emit("downloaded");
}
</script>

<template>
  <div class="ui-codes">
    <ul class="ui-codes__list" :aria-label="title ?? text.recoveryCodesList">
      <li v-for="code in codes" :key="code"><code class="ui-codes__code">{{ code }}</code></li>
    </ul>
    <div class="ui-codes__actions">
      <button type="button" class="ui-btn" @click="copy">{{ text.copyCodes }}</button>
      <button type="button" class="ui-btn" @click="download">{{ text.downloadCodes }}</button>
    </div>
    <p class="ui-codes__status" :class="{ 'ui-codes__status--error': copyFailed }" role="status">{{ status }}</p>
  </div>
</template>
