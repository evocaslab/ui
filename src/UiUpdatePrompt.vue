<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useFocusWhenRemoved } from "./shell/keepFocus";
import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * "A new version is available" with a Reload button, for `useUpdateCheck`'s `updateAvailable`. The region is always in
 * the page (role=status), so its text is announced when it appears. The library never reloads: the button runs the
 * optional `beforeReload` (await it: flush a draft, save a note), then emits `reload`, and the app calls
 * `location.reload()`. Unsaved form values survive the reload when the form's guard has a `draftKey` (`useUnsavedGuard`/`useFormGuard`).
 *
 * With vite-plugin-pwa (`registerType: "prompt"`):
 * `const { needRefresh, updateServiceWorker } = useRegisterSW();` then
 * `<UiUpdatePrompt :available="needRefresh" dismissible @reload="updateServiceWorker(true)" @dismiss="needRefresh = false" />`
 */
const props = withDefaults(
  defineProps<{
    available: boolean;
    version?: string | undefined;
    beforeReload?: (() => void | Promise<void>) | undefined;
    /** Shows a "Later" button that emits `dismiss`; the app hides the prompt until the next check. */
    dismissible?: boolean;
    /** The dismiss button's label; default is the shell text `updateLater` ("Later"). */
    laterLabel?: string | undefined;
  }>(),
  { version: undefined, beforeReload: undefined, dismissible: false, laterLabel: undefined },
);
const emit = defineEmits<{ reload: []; dismiss: [] }>();
const text = useShellText();

// "Later" takes the prompt away.
const box = useTemplateRef<HTMLElement>("box");
useFocusWhenRemoved(() => props.available, () => box.value);
async function reload(): Promise<void> {
  await props.beforeReload?.();
  emit("reload");
}
</script>

<template>
  <div role="status">
    <div v-if="available" ref="box" class="ui-update">
      <span class="ui-update__text">{{ text.updateAvailable }}<template v-if="version !== undefined">{{ ` ${fmt(text.updateVersion, { n: version })}` }}</template></span>
      <button type="button" class="ui-btn" @click="reload">{{ text.reload }}</button>
      <button v-if="dismissible" type="button" class="ui-btn" @click="emit('dismiss')">{{ laterLabel ?? text.updateLater }}</button>
    </div>
  </div>
</template>
