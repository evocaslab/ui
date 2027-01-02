<script lang="ts">
export default { inheritAttrs: false };
</script>

<script setup lang="ts">
import { computed, useTemplateRef, watch } from "vue";

import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { logTechnical, userCause } from "./lists/userError";
import { vSaid } from "./shell/announce";
import { useFocusAfterSwap } from "./shell/keepFocus";
import type { SectionLoad } from "./shell/loadState";
import { useShellText } from "./shell/shellText";

/**
 * One section of a page that loads on its own: a placeholder of about the content's size while the first answer is
 * pending (a labelled spinner joins it after 200 ms, so a fast load never flashes it), an error with a retry button when
 * there is none, else the default slot. Pass `load` from `useSectionLoad` to drive all five states (`fresh`, `seed`,
 * `previous`, `pending`, `failed`) automatically: `previous` marks old content `inert` and `aria-busy="true"`, and a
 * failed refresh keeps the current data on screen with one quiet line and Retry. After a retry by keyboard the focus
 * follows: to the placeholder, then to the content. Data already on screen stays while it renews: pass `pending` only
 * for a section without data. `error` is a message, or an `Error`: its text is shown when it is a `UserFacingError`, any
 * other one shows the kit's general words (`errorText`) and goes to the console. The `error` slot (scope `{ message }`) replaces its
 * text and the `hint` slot adds help under it; the `icon` slot puts an icon before the error text. `testid` sets
 * `data-testid` to `<testid>-skeleton` on the placeholder, `<testid>-error` on the error box, `<testid>-previous` on
 * previous content, and `<testid>-refresh-error` on the quiet failed-refresh line (it wins over a `data-testid`
 * attribute). The wrapper is `aria-busy` and announces `label` as a polite status. Replace the placeholder with the
 * `skeleton` slot. Attributes (a `data-testid`, a class) go on the placeholder, previous, and error boxes, not on the
 * content.
 */
const props = withDefaults(
  defineProps<{
    pending?: boolean;
    error?: Error | string | null;
    label: string;
    height?: number;
    testid?: string | undefined;
    load?: SectionLoad<unknown> | undefined;
  }>(),
  { pending: false, error: "", height: 120 },
);
const emit = defineEmits<{ retry: [] }>();
const text = useShellText();
const rawError = computed(() => {
  if (props.error instanceof Error) return props.error;
  if (props.error !== null && props.error !== "") return props.error;
  return props.load?.error.value;
});
const message = computed(() => {
  if (rawError.value === undefined || rawError.value === null || rawError.value === "") return "";
  return userCause(rawError.value) || text.errorText;
});
watch(rawError, (error) => { logTechnical(error, `UiLoadSection "${props.label}"`); }, { immediate: true });
const isPrevious = computed(() => props.load?.state.value === "previous");
const refreshFailed = computed(() => props.load?.refreshFailed.value === true);
const isPending = computed(() => (props.load !== undefined ? props.load.state.value === "pending" : props.pending));
const failed = computed(() => {
  if (props.load !== undefined) return props.load.state.value === "failed";
  return message.value !== "" || props.error instanceof Error;
});
// A failure may carry no message (`isError` without an error value): the box still says something.
const shownMessage = computed(() => (message.value !== "" ? message.value : text.errorText));
const box = useTemplateRef<HTMLElement>("box");
useFocusAfterSwap(
  () => (failed.value ? "error" : isPending.value ? "pending" : isPrevious.value ? "previous" : "ready"),
  () => box.value,
);
</script>

<template>
  <div v-if="isPending && !failed" ref="box" v-bind="$attrs" :data-testid="testid === undefined ? $attrs['data-testid'] : `${testid}-skeleton`" class="ui-load" aria-busy="true" :style="{ minHeight: `${height}px` }">
    <span v-said class="ui-load__sr" role="status" aria-live="off">{{ fmt(text.loadingLabel, { label }) }}</span>
    <div class="ui-load__hint" aria-hidden="true"><span class="ui-load__spin" /><span>{{ label }}</span></div>
    <slot name="skeleton"><div class="ui-load__block" :style="{ height: `${height}px` }" /></slot>
  </div>
  <div v-else-if="failed" ref="box" v-bind="$attrs" :data-testid="testid === undefined ? $attrs['data-testid'] : `${testid}-error`" class="ui-load__error" role="alert">
    <div><slot name="icon" /><slot name="error" :message="shownMessage"><p>{{ shownMessage }}</p></slot><slot name="hint" /></div>
    <button type="button" class="ui-load__retry" @click="emit('retry')">{{ text.retry }}</button>
  </div>
  <div v-else-if="isPrevious" ref="box" v-bind="$attrs" :data-testid="testid === undefined ? $attrs['data-testid'] : `${testid}-previous`" class="ui-load ui-load__previous" aria-busy="true" inert data-load-state="previous">
    <span v-said class="ui-load__sr" role="status" aria-live="off">{{ fmt(text.loadingLabel, { label }) }}</span>
    <div class="ui-load__hint" aria-hidden="true"><span class="ui-load__spin" /><span>{{ label }}</span></div>
    <slot />
  </div>
  <div v-else-if="refreshFailed" class="ui-load__ready" data-load-state="fresh">
    <slot />
    <div :data-testid="testid === undefined ? undefined : `${testid}-refresh-error`" v-said class="ui-load__refresh-error" role="status" aria-live="off">
      <slot name="error" :message="shownMessage"><span>{{ shownMessage }}</span></slot>
      <button type="button" class="ui-load__retry" @click="emit('retry')">{{ text.retry }}</button>
    </div>
  </div>
  <slot v-else />
</template>
