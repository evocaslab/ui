<script setup lang="ts">
import { ref, useTemplateRef } from "vue";

import { useNativeDialog, useScrollLock } from "@evocaslab/ui";

// A native <dialog>: open with showModal, Esc closes it and sets the flag back, page scroll is locked while open.
// The template ref's key must not be the name of a setup binding ("dialog" below), or Vue writes the element there.
const element = useTemplateRef<HTMLDialogElement>("dialog-element");
const dialog = useNativeDialog(element);

// The lock alone, for an overlay of your own: it follows the flag.
const sheet = ref(false);
const lock = useScrollLock(sheet);
</script>

<template>
  <div style="display: grid; gap: 1rem; max-width: 32rem">
    <button type="button" class="ui-btn" @click="dialog.show()">Open the native dialog</button>
    <p role="status">Last answer: {{ dialog.returnValue.value || "none" }}</p>
    <label><input v-model="sheet" type="checkbox" /> Lock page scroll</label>
    <p>Page scroll locked by this holder: {{ lock.locked.value ? "yes" : "no" }}</p>
  </div>

  <dialog ref="dialog-element" aria-labelledby="native-dialog-title" class="demo-native-dialog">
    <h2 id="native-dialog-title">Native dialog</h2>
    <p>Esc or a button closes it; focus goes back to the button that opened it.</p>
    <form method="dialog">
      <button type="submit" class="ui-btn" value="cancel">Cancel</button>
      <button type="submit" class="ui-btn" value="ok">OK</button>
    </form>
  </dialog>
</template>

<style scoped>
.demo-native-dialog {
  max-width: 24rem;
  background: Canvas;
  color: CanvasText;
  border: 1px solid;
  border-radius: 6px;
}
</style>
