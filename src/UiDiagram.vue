<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";

import "./static/diagram.css";
import { mountDiagram, type DiagramHandle } from "./diagram/diagramCore.js";
import { usePartsText } from "./partsText";

/**
 * A diagram an Atlas drawing (or any SVG with the same marks) becomes interactive in: hover and pin with the path lit,
 * arrow keys, step-through, zoom, pan and fit (`f`, `0`) and box tooltips. Put the `<svg data-atlas>` in the default
 * slot, with an optional `<script type="application/json">` of box texts (`docs/diagram.md` has the markup contract).
 * `selected` (`v-model:selected`) is the pinned box id. The words of the controls: `lang`, else `provideUiText`'s
 * `parts.diagram`, else the page's language. The framework-free twin is `<ui-diagram>` of `static/diagram.js`;
 * both run the same logic. A picture that the app replaces later is taken up again.
 */
const props = withDefaults(defineProps<{ selected?: string | null; lang?: string | undefined }>(), {
  selected: null,
  lang: undefined,
});
const emit = defineEmits<{ "update:selected": [id: string | null] }>();
defineSlots<{ default?: () => unknown }>();

const text = usePartsText();
const host = ref<HTMLElement | null>(null);
let handle: DiagramHandle | null = null;
let observer: MutationObserver | null = null;

function unmount(): void {
  handle?.destroy();
  handle = null;
}

function sync(): void {
  const root = host.value;
  if (root === null) return;
  // Still the same picture, still in the page: nothing to do.
  if (handle !== null && root.contains(handle.svg)) return;
  unmount();
  handle = mountDiagram(root, props.lang === undefined ? { text: text.diagram } : { lang: props.lang });
  handle?.select(props.selected);
}

function onSelect(event: Event): void {
  emit("update:selected", (event as CustomEvent<{ id: string | null }>).detail.id); // reason: the core's own event
}

onMounted(() => {
  host.value?.addEventListener("ui-diagram-select", onSelect);
  sync();
  if (host.value !== null) {
    observer = new MutationObserver(sync);
    observer.observe(host.value, { childList: true, subtree: true });
  }
});

onBeforeUnmount(() => {
  observer?.disconnect();
  observer = null;
  host.value?.removeEventListener("ui-diagram-select", onSelect);
  unmount();
});

watch(
  () => props.selected,
  (id) => handle?.select(id),
);
watch(
  () => [props.lang, text.diagram],
  () => {
    unmount();
    sync();
  },
);
</script>

<template>
  <div ref="host"><slot /></div>
</template>
