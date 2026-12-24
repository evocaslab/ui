<script setup lang="ts">
import { nextTick, ref } from "vue";

import "./dialogActions.css";
import DialogTitle from "./DialogTitle.vue";
import { useDialogConfig } from "./dialogs/dialogText";
import type { UnsavedGuard } from "./forms/useUnsavedGuard";
import { useUiIcons, vuetifyIcon } from "./icons";
import MovableDialog from "./MovableDialog.vue";

/**
 * The "discard unsaved changes?" question of a dialog form. "Keep editing" is the focused default, Esc and a click
 * outside mean the same. Texts and icons come from `uiDialogConfigKey`.
 */
defineProps<{ guard: UnsavedGuard }>();

const { text, icons } = useDialogConfig();
const resolve = useUiIcons();
const draw = (icon: string) => vuetifyIcon(resolve(icon));
const keep = ref<{ $el: HTMLElement } | null>(null);

// The HTML `autofocus` attribute is ignored for an element added after page load, and `v-dialog` focuses its own
// content right after `after-enter`: focus the safe answer once that is done.
function focusKeep(): void {
  void nextTick(() => keep.value?.$el.focus());
}
</script>

<template>
  <MovableDialog
    :model-value="guard.confirming.value"
    name="discard"
    :expandable="false"
    max-width="420"
    persistent
    @update:model-value="guard.keepEditing()"
    @after-enter="focusKeep"
  >
    <v-card data-testid="discard-dialog">
      <DialogTitle :icon="icons.discardWarning" icon-color="warning">{{ text.unsavedTitle }}</DialogTitle>
      <v-card-text>{{ text.unsavedText }}</v-card-text>
      <v-card-actions class="ui-dialog-actions ui-dialog-actions--destructive">
        <v-spacer />
        <v-btn ref="keep" data-testid="discard-keep" @click="guard.keepEditing()">{{ text.unsavedKeep }}</v-btn>
        <v-btn
          color="error"
          variant="flat"
          :prepend-icon="draw(icons.discard)"
          data-testid="discard-confirm"
          @click="guard.discard()"
          >{{ text.unsavedDiscard }}</v-btn
        >
      </v-card-actions>
    </v-card>
  </MovableDialog>
</template>
