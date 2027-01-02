<script setup lang="ts">
import { computed, ref, useId, useSlots } from "vue";

import "./zoom/zoomBox.css";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import { DIAGRAM_ZOOM_MAX, DIAGRAM_ZOOM_MIN, DIAGRAM_ZOOM_STEP, useDiagramZoom } from "./zoom/diagramZoom";

/**
 * A scrolling box that zooms and pans the picture in its default slot (an `<svg>` with a `viewBox`; its width is set
 * from the scale, its height follows the aspect ratio). A title row holds Zoom out, the level, Zoom in and Reset zoom.
 * Mouse: Ctrl + wheel zooms about the pointer, drag pans while zoomed, double click zooms in or resets. Touch: two-finger
 * pinch zooms, one finger scrolls. Keys while focus is inside and not in a text field: + and - zoom, 0 resets, arrow
 * keys pan while the box has the focus. The printout shows the whole picture, unzoomed. `min`, `max` and `step` are
 * read once at setup. The default slot gets `{ scale }`. Slots: `title` (replaces `title`), `toolbar` (extra buttons
 * before the zoom buttons). The CSS variable `--ui-zoom-max-height` caps the box (default 80vh). Texts: `zoomLabel`,
 * `zoomIn`, `zoomOut`, `zoomReset`, `zoomLevel` from `uiShellConfigKey` (Ukrainian: "Схема", "Збільшити", "Зменшити",
 * "Скинути масштаб", "{n} %").
 */
const props = withDefaults(defineProps<{ title?: string | undefined; min?: number; max?: number; step?: number }>(), {
  title: undefined,
  min: DIAGRAM_ZOOM_MIN,
  max: DIAGRAM_ZOOM_MAX,
  step: DIAGRAM_ZOOM_STEP,
});
defineSlots<{
  default?: (scope: { scale: number }) => unknown;
  title?: () => unknown;
  toolbar?: () => unknown;
}>();
const slots = useSlots();
const text = useShellText();
const titleId = useId();
const box = ref<HTMLElement | null>(null);
const { scale, dragging, zoomed, canZoomIn, canZoomOut, zoomIn, zoomOut, reset, handlers } = useDiagramZoom(box, {
  min: props.min,
  max: props.max,
  step: props.step,
});
/** A function, not a `computed`: slots are not reactive, and one may appear after the first render. */
function hasTitle(): boolean {
  return props.title !== undefined || slots.title !== undefined;
}
const level = computed(() => fmt(text.zoomLevel, { n: Math.round(scale.value * 100) }));
</script>

<template>
  <div class="ui-zoom" :data-zoomed="zoomed" :data-dragging="dragging" @keydown="handlers.onKeydown">
    <div class="ui-zoom__head">
      <span v-if="hasTitle()" :id="titleId" class="ui-zoom__title"><slot name="title">{{ title }}</slot></span>
      <div class="ui-zoom__tools">
        <slot name="toolbar" />
        <button
          type="button"
          class="ui-zoom__btn"
          :aria-label="text.zoomOut"
          :title="text.zoomOut"
          :aria-disabled="!canZoomOut"
          data-testid="zoom-out"
          @click="zoomOut"
        >
          <span aria-hidden="true">−</span>
        </button>
        <span class="ui-zoom__level" aria-live="polite" data-testid="zoom-level">{{ level }}</span>
        <button
          type="button"
          class="ui-zoom__btn"
          :aria-label="text.zoomIn"
          :title="text.zoomIn"
          :aria-disabled="!canZoomIn"
          data-testid="zoom-in"
          @click="zoomIn"
        >
          <span aria-hidden="true">+</span>
        </button>
        <button type="button" class="ui-zoom__btn" aria-keyshortcuts="0" :aria-disabled="!zoomed" data-testid="zoom-reset" @click="reset">
          {{ text.zoomReset }}
        </button>
      </div>
    </div>
    <!-- The box is a tab stop so the keyboard can scroll and pan it (axe: scrollable-region-focusable). -->
    <div
      ref="box"
      class="ui-zoom__box"
      role="group"
      tabindex="0"
      :aria-labelledby="hasTitle() ? titleId : undefined"
      :aria-label="hasTitle() ? undefined : text.zoomLabel"
      :style="{ '--ui-zoom-scale': String(scale) }"
      :data-zoom="scale.toFixed(2)"
      data-testid="zoom-box"
      @wheel="handlers.onWheel"
      @dblclick="handlers.onDblclick"
      @pointerdown="handlers.onPointerdown"
      @pointermove="handlers.onPointermove"
      @pointerup="handlers.onPointerup"
      @pointercancel="handlers.onPointerup"
      @click.capture="handlers.onClickCapture"
    >
      <slot :scale="scale" />
    </div>
  </div>
</template>
