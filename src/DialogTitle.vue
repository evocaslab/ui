<script setup lang="ts">
import { computed, inject } from "vue";

import "./dialog.css";
import { useDialogConfig } from "./dialogs/dialogText";
import { useUiIcons, vuetifyIcon } from "./icons";
import { dialogFrameKey } from "./dialogs/movableDialog";

/**
 * The title bar of a `MovableDialog`: drag it to move the dialog, double-click it or use the button to expand it
 * to full screen. `icon` shows a decorative icon before the text (`iconColor` tints it); the text labels the dialog
 * (`aria-labelledby`). `subtitle` shows a second line; `unsaved` shows the "Unsaved changes" badge; `onClose` adds
 * the close button (a dialog with its own Cancel can leave it out). Outside a `MovableDialog` it is a plain title.
 * Texts and icons come from `uiDialogConfigKey`. `icon` is a meaning (`"save"`, see `UI_ICONS`), an SVG path or a name
 * of the app's Vuetify icon set; the kit's own icons need no icon font.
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
const resolve = useUiIcons();
const draw = (icon: string | undefined, required = false) => vuetifyIcon(resolve(icon, required));
const titleIcon = computed(() => draw(props.icon));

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
    <v-icon
      v-if="titleIcon"
      :icon="titleIcon"
      v-bind="iconColor === undefined ? {} : { color: iconColor }"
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
    <!-- The label goes on the content: that element holds role="tooltip" since Vuetify 4.4.2. -->
    <v-tooltip
      v-if="frame?.canExpand.value"
      :text="toggleTip"
      :content-props="{ 'aria-label': toggleTip }"
      location="bottom"
    >
      <template #activator="{ props: tipProps }">
        <v-btn
          v-bind="tipProps"
          :icon="draw(frame.fullscreen.value ? icons.fullscreenExit : icons.fullscreen, true)"
          variant="text"
          size="small"
          :aria-label="toggleLabel"
          :aria-pressed="frame.fullscreen.value"
          data-testid="dialog-fullscreen"
          @click="frame.toggleFullscreen()"
        />
      </template>
    </v-tooltip>
    <v-btn
      v-if="props.onClose"
      :icon="draw(icons.close, true)"
      variant="text"
      size="small"
      :aria-label="text.close"
      data-testid="dialog-close"
      @click="props.onClose()"
    />
  </v-card-title>
</template>
