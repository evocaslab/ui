<script setup lang="ts">
import { computed, inject } from "vue";

import "./dialog.css";
import DialogIcon from "./dialogs/DialogIcon.vue";
import { useDialogConfig } from "./dialogs/dialogText";
import { dialogFrameKey } from "./dialogs/movableDialog";

/**
 * The title bar of a `MovableDialog`: drag it to move the dialog, double-click it or use the button to expand it
 * to full screen. `icon` shows a decorative icon before the text (`iconColor` tints it); the text labels the dialog
 * (`aria-labelledby`). `subtitle` shows a second line; `unsaved` shows the "Unsaved changes" badge; `onClose` adds
 * the close button (a dialog with its own Cancel can leave it out). Outside a `MovableDialog` it is a plain title.
 * Texts and icons come from `uiDialogConfigKey` (English and inline SVG paths by default).
 */
const props = defineProps<{
  subtitle?: string | undefined;
  onClose?: () => void;
  unsaved?: boolean;
  icon?: string | undefined;
  iconColor?: string | undefined;
}>();
const { text, icons } = useDialogConfig();
const frame = inject(dialogFrameKey, null);

const toggleLabel = computed(() => (frame?.fullscreen.value ? text.restore : text.expand));
const toggleTip = computed(() => (frame?.fullscreen.value ? text.restoreTip : text.expandTip));
</script>

<template>
  <v-card-title
    class="d-flex ga-3 text-wrap"
    :class="[subtitle ? 'align-start' : 'align-center', { 'ui-dialog-title--movable': frame?.canMove.value }]"
    data-testid="dialog-title"
    @pointerdown="frame?.onPointerdown($event)"
    @dblclick="frame?.onDblclick($event)"
  >
    <slot name="prepend" />
    <DialogIcon
      v-if="icon"
      :icon="icon"
      :color="iconColor"
      size="28"
      :class="{ 'mt-1': subtitle }"
      data-testid="dialog-icon"
    />
    <div :id="frame?.titleId" class="flex-grow-1 text-break" style="min-width: 0">
      <slot />
      <v-chip
        v-if="unsaved"
        size="x-small"
        color="warning"
        variant="tonal"
        class="ui-dialog-title__badge"
        data-testid="dialog-unsaved"
        >{{ text.unsavedBadge }}</v-chip
      >
      <div v-if="subtitle" class="ui-dialog-title__subtitle text-medium-emphasis">{{ subtitle }}</div>
    </div>
    <slot name="actions" />
    <v-tooltip v-if="frame?.canExpand.value" :text="toggleTip" :aria-label="toggleTip" location="bottom">
      <template #activator="{ props: tipProps }">
        <v-btn
          v-bind="tipProps"
          icon
          variant="text"
          size="small"
          :aria-label="toggleLabel"
          :aria-pressed="frame.fullscreen.value"
          data-testid="dialog-fullscreen"
          @click="frame.toggleFullscreen()"
        >
          <DialogIcon :icon="frame.fullscreen.value ? icons.fullscreenExit : icons.fullscreen" />
        </v-btn>
      </template>
    </v-tooltip>
    <v-btn
      v-if="props.onClose"
      icon
      variant="text"
      size="small"
      :aria-label="text.close"
      data-testid="dialog-close"
      @click="props.onClose()"
    >
      <DialogIcon :icon="icons.close" />
    </v-btn>
  </v-card-title>
</template>
