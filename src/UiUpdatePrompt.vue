<script setup lang="ts">
import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * "A new version is available" with a Reload button, for `useUpdateCheck`'s `updateAvailable`. The region is always in
 * the page (role=status), so its text is announced when it appears. The library never reloads: the button runs the
 * optional `beforeReload` (await it: flush a draft, save a note), then emits `reload`, and the app calls
 * `location.reload()`. Unsaved form values survive the reload when the form's guard has a `draftKey` (`useUnsavedGuard`/`useFormGuard`).
 */
const props = defineProps<{ available: boolean; version?: string | undefined; beforeReload?: (() => void | Promise<void>) | undefined }>();
const emit = defineEmits<{ reload: [] }>();
const text = useShellText();

async function reload(): Promise<void> {
  await props.beforeReload?.();
  emit("reload");
}
</script>

<template>
  <div role="status">
    <div v-if="available" class="ui-update">
      <span class="ui-update__text">{{ text.updateAvailable }}<template v-if="version !== undefined">{{ ` ${fmt(text.updateVersion, { n: version })}` }}</template></span>
      <button type="button" class="ui-btn" @click="reload">{{ text.reload }}</button>
    </div>
  </div>
</template>
