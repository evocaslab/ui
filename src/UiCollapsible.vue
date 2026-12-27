<script setup lang="ts">
import { inject, watch } from "vue";

import "./collapsible.css";
import { accordionKey } from "./accordion";
import { useDisclosure } from "./useDisclosure";

/**
 * A collapsible section by the org's `collapsibles` practice (WAI-ARIA APG disclosure): a real button with `aria-expanded`
 * and `aria-controls`, and the region it controls. The body stays mounted while collapsed (typed values survive)
 * unless `lazy`; a collapsed region is `inert`. `reveal` opens it when it turns true and never closes it.
 * `headingLevel` wraps the button in an `h<n>` when the title is a heading. Inside a `UiAccordion`, `name` identifies
 * the section and only one is open. `variant`: `plain` (default) for a section of a page or a row of a group, `card` for a
 * section that stands alone among other content (bordered, tinted header), `link` for a small extra inside a text or a form
 * (a text-style trigger). Two or more sections in a row go in a `UiCollapsibleGroup`. `storagePrefix` overrides the key prefix of `persistKey`. Slots: `title` (scoped `open`),
 * the default body, and `actions` (scoped `open`): buttons or links shown in the header row beside the trigger, outside
 * the button and the heading, so they never toggle the section or become part of its name; with it, the heading and the
 * actions sit in a `.ui-collapsible__bar` flex row. Without `actions` the markup is unchanged.
 */
const props = withDefaults(
  defineProps<{
    lazy?: boolean;
    persistKey?: string | undefined;
    reveal?: boolean;
    headingLevel?: 2 | 3 | 4 | 5 | 6 | undefined;
    name?: string | undefined;
    variant?: "plain" | "card" | "link";
    storagePrefix?: string | undefined;
  }>(),
  { lazy: false, persistKey: undefined, reveal: false, headingLevel: undefined, name: undefined, variant: "plain", storagePrefix: undefined },
);
const open = defineModel<boolean>({ default: false });
const accordion = inject(accordionKey, null);

const disclosure = useDisclosure({
  defaultOpen: open.value,
  ...(props.persistKey === undefined ? {} : { persistKey: props.persistKey }),
  ...(props.storagePrefix === undefined ? {} : { storagePrefix: props.storagePrefix }),
});

// Inside an accordion the group owns the state; alone, the disclosure owns it and the model mirrors it.
function grouped(): boolean {
  return accordion !== null && props.name !== undefined;
}
function setOpen(value: boolean): void {
  if (grouped()) {
    if (value) accordion?.open(props.name ?? "");
    else if (accordion?.openName.value === props.name) accordion?.open(null);
  }
  disclosure.open.value = value;
}
if (grouped()) {
  if (disclosure.open.value) accordion?.open(props.name ?? "");
  else disclosure.open.value = accordion?.openName.value === props.name;
  watch(
    () => accordion?.openName.value,
    (current) => {
      disclosure.open.value = current === props.name;
    },
  );
}
open.value = disclosure.open.value;
watch(disclosure.open, (value) => (open.value = value));
watch(open, (value) => {
  if (value !== disclosure.open.value) setOpen(value);
});
watch(
  () => props.reveal,
  (value) => {
    if (value) setOpen(true);
  },
  { immediate: true },
);

function toggle(): void {
  const next = !disclosure.open.value;
  disclosure.toggle();
  setOpen(next);
}
</script>

<template>
  <div class="ui-collapsible" :class="[`ui-collapsible--${variant}`, { 'ui-collapsible--open': disclosure.open.value }]">
    <div v-if="$slots.actions" class="ui-collapsible__bar">
      <component :is="headingLevel ? `h${String(headingLevel)}` : 'div'" class="ui-collapsible__head">
        <button type="button" class="ui-collapsible__trigger" v-bind="disclosure.triggerAttrs.value" @click="toggle">
          <span class="ui-collapsible__title"><slot name="title" :open="disclosure.open.value" /></span>
          <span class="ui-collapsible__chevron" aria-hidden="true" />
        </button>
      </component>
      <div class="ui-collapsible__actions"><slot name="actions" :open="disclosure.open.value" /></div>
    </div>
    <component :is="headingLevel ? `h${String(headingLevel)}` : 'div'" v-else class="ui-collapsible__head">
      <button type="button" class="ui-collapsible__trigger" v-bind="disclosure.triggerAttrs.value" @click="toggle">
        <span class="ui-collapsible__title"><slot name="title" :open="disclosure.open.value" /></span>
        <span class="ui-collapsible__chevron" aria-hidden="true" />
      </button>
    </component>
    <div
      :id="disclosure.regionId"
      class="ui-collapsible__region"
      role="group"
      :aria-labelledby="disclosure.triggerId"
      :inert="disclosure.open.value ? undefined : true"
    >
      <div class="ui-collapsible__clip">
        <div v-if="!lazy || disclosure.open.value" class="ui-collapsible__body">
          <slot />
        </div>
      </div>
    </div>
  </div>
</template>
