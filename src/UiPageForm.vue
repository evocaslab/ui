<script setup lang="ts">
import { held, useFocusParkedWhileBusy } from "./shell/keepFocus";
import { computed, getCurrentInstance, nextTick, ref, useSlots, useTemplateRef, watch } from "vue";

import { isSubmitShortcut } from "./dialogs/formKeys";
import DiscardDialog from "./DiscardDialog.vue";
import { useFormGuard, type FormGuard } from "./forms/useUnsavedGuard";
import type { PageCrumb, PageDetailStatus, PageHeaderProps } from "./pages/pageHeader";
import { providePageForm } from "./pages/pageFormFields";
import PageFrame from "./pages/PageFrame.vue";
import { usePageText } from "./pages/pageText";
import UiActionButton from "./UiActionButton.vue";

/**
 * A form page: `UiPageHeader`, the fields in the default slot inside a `<form>` and a sticky action bar with Save and
 * Cancel (labels from `uiPageConfigKey`, or `save-label` and `cancel-label` for a form that says something else, such as
 * "Create account"; `cancel` event, `no-cancel` drops the button). A submit first runs the `rules`
 * of the shared fields and Vuetify inputs inside it: when one fails, nothing is emitted and the first invalid field gets
 * the focus, natively `required` fields included; else `submit` (the form is not sent to the server). A field's `error` from the server does not hold the
 * next submit back. While `busy` the fields are disabled, the form is `aria-busy` and Save says Saving (or `saving-label`). Ctrl+Enter /
 * Cmd+Enter submits from any field inside the form. `novalidate` disables native HTML validation and `form-label` sets
 * the form's accessible name. `save-error` (when not empty) is shown as an alert over the bar.
 * Group the fields in `UiPageBlock`; a `<div class="ui-page__pair">` puts two short ones side by side. The form is at most
 * `--ui-page-form-width` (48rem) wide.
 * Unsaved changes: pass `model` (the values the form edits; passing the prop switches the guard on, so it may still be
 * `undefined` while a query loads) and the page asks before a route change, a tab close or Cancel while they differ, in
 * every `status`. The clean state is taken when the model first arrives, when `status` turns `ready` (unless the page
 * left `ready` with unsaved edits), after `cancel` is handled and when a save ends (`busy` back to false with no
 * `save-error` and no invalid field), so a page may leave right after that. A save without `busy` calls `saved()`
 * (exposed). The question is `DiscardDialog`, which needs Vuetify: without it fill the `discard` slot ({ guard }).
 * Replace the buttons with `save` ({ busy }), `cancel` ({ busy, cancel }) or the whole bar with `actions-bar`
 * ({ busy }). The header's own `actions` slot is separate. Other slots: `footer`, `link`, `loading`, `empty`, `error`,
 * `forbidden`, `gone`.
 */
const props = defineProps<
  PageHeaderProps & {
    status: PageDetailStatus;
    busy?: boolean | undefined;
    error?: string | undefined;
    name?: string | undefined;
    saveError?: string | undefined;
    model?: unknown;
    noCancel?: boolean | undefined;
    saveLabel?: string | undefined;
    savingLabel?: string | undefined;
    cancelLabel?: string | undefined;
    novalidate?: boolean | undefined;
    formLabel?: string | undefined;
  }
>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; action: []; submit: []; cancel: [] }>();
const slots = useSlots();
const text = usePageText();
const frame = computed(() => ({
  title: props.title,
  subtitle: props.subtitle,
  crumbs: props.crumbs,
  action: props.action,
  help: props.help,
  helpKey: props.helpKey,
  status: props.status,
  error: props.error,
  name: props.name,
}));
/** A function, not a `computed`: slots are not reactive, and one may appear after the first render. */
function passed(): string[] {
  return Object.keys(slots).filter((slot) => ["actions", "meta", "footer", "link", "loading", "empty", "error", "forbidden", "gone"].includes(slot));
}

const fields = providePageForm(() => props.busy === true);
const form = useTemplateRef<HTMLFormElement>("form");
const INVALID = '[aria-invalid="true"], .v-input--error input, .v-input--error textarea';
/** Move to the first field marked invalid, by the shared fields (`aria-invalid`) or by Vuetify. */
function focusInvalid(): boolean {
  const first = form.value?.querySelector<HTMLElement>(INVALID) ?? null;
  first?.focus();
  return first !== null;
}

let refusing = false;
let telling = false;
/**
 * A natively invalid field (`required`, `min`, a half-typed date) stops the submit before the rules run, and the browser
 * then tells of one field in a bubble. Run the rules instead, so that every field says its own message; the browser
 * speaks only for a first wrong field that has none.
 */
async function refuse(event: Event): Promise<void> {
  if (telling) return;
  event.preventDefault();
  // One event per invalid field.
  if (refusing) return;
  refusing = true;
  await fields.validate().finally(() => {
    refusing = false;
  });
  await nextTick();
  const first = form.value?.querySelector<HTMLInputElement>(`${INVALID}, :is(input, select, textarea):invalid`);
  if (first?.matches(INVALID) !== false) {
    first?.focus();
    return;
  }
  telling = true;
  first.reportValidity();
  telling = false;
}

// Whether `model` was passed, not its value: data from a query fills it after the page was created.
const guarded = "model" in (getCurrentInstance()?.vnode.props ?? {});
const guard: FormGuard | undefined = guarded ? useFormGuard(() => props.model) : undefined;
/** Unsaved edits were on the page when it left `ready`: coming back must not take them as the clean state. */
let unsavedHeld = false;
/** Take the current values as the clean state. */
function clean(): void {
  guard?.rebase();
  unsavedHeld = false;
}
/** Cancel asked about unsaved changes: the answer "Discard" then emits `cancel`. */
const cancelling = ref(false);
const asking: FormGuard | undefined =
  guard === undefined
    ? undefined
    : {
        ...guard,
        discard: () => {
          guard.discard();
          if (cancelling.value) {
            emit("cancel");
            // The handler may have put the values back: that is the clean state now.
            clean();
          }
          cancelling.value = false;
        },
        keepEditing: () => {
          cancelling.value = false;
          guard.keepEditing();
        },
      };
function cancel(): void {
  if (guard?.dirty.value === true) {
    cancelling.value = true;
    guard.requestClose();
  } else emit("cancel");
}

let checking = false;
async function submit(): Promise<void> {
  if (props.busy === true || checking) return;
  if (fields.any()) {
    checking = true;
    const valid = await fields.validate().finally(() => {
      checking = false;
    });
    if (!valid) {
      await nextTick();
      focusInvalid();
      return;
    }
  }
  emit("submit");
  await nextTick();
  focusInvalid();
}

function onFormKeydown(event: KeyboardEvent): void {
  if (!isSubmitShortcut(event)) return;
  event.preventDefault();
  void submit();
}

const filled = (): boolean => props.model !== undefined && props.model !== null;
let arrived = filled();
watch(
  filled,
  (now) => {
    if (!now || arrived) return;
    arrived = true;
    clean();
  },
  { flush: "post" },
);
watch(
  () => props.status,
  (status, was) => {
    if (was === "ready") unsavedHeld = guard?.dirty.value === true;
    else if (status === "ready" && !unsavedHeld) clean();
  },
  { flush: "post" },
);
// In the same flush as the props (no `nextTick`): a `router.push` right after the save must already find it clean.
watch(
  () => props.busy,
  (busy, was) => {
    if (was === true && busy !== true && !focusInvalid() && !props.saveError) clean();
  },
  { flush: "post" },
);
defineExpose({ saved: clean, focusInvalid });
// A disabled fieldset drops the focus to the page: it waits on the form.
const fieldsBox = useTemplateRef<HTMLFieldSetElement>("fieldsBox");
useFocusParkedWhileBusy(() => fieldsBox.value, () => form.value, () => props.busy === true);
</script>

<template>
  <PageFrame v-bind="frame" :skeleton="{ view: 'table', rows: 5, columns: 1 }" @navigate="emit('navigate', $event)" @retry="emit('retry')" @action="emit('action')">
    <template v-for="slot in passed()" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <form ref="form" class="ui-page__form" :aria-busy="busy ? 'true' : undefined" :aria-label="formLabel" :novalidate="novalidate" @submit.prevent="submit" @invalid.capture="refuse" @keydown="onFormKeydown">
      <fieldset ref="fieldsBox" class="ui-page__fields" :disabled="busy">
        <slot />
      </fieldset>
      <p v-if="saveError" class="ui-page__save-error" role="alert">{{ saveError }}</p>
      <div class="ui-page__actionbar">
        <slot name="actions-bar" :busy="busy === true">
          <span v-if="guard !== undefined" class="ui-page__unsaved" role="status">{{ guard.dirty.value ? text.unsaved : "" }}</span>
          <slot v-if="noCancel !== true" name="cancel" :busy="busy === true" :cancel="cancel">
            <UiActionButton v-bind="held(busy === true)" :on-click="cancel">{{ cancelLabel ?? text.cancel }}</UiActionButton>
          </slot>
          <slot name="save" :busy="busy === true">
            <UiActionButton type="submit" variant="primary" :busy="busy === true">{{ busy === true ? (savingLabel ?? text.saving) : (saveLabel ?? text.save) }}</UiActionButton>
          </slot>
        </slot>
      </div>
    </form>
    <template v-if="asking !== undefined" #overlay>
      <slot v-if="$slots.discard" name="discard" :guard="asking" />
      <DiscardDialog v-else :guard="asking" />
    </template>
  </PageFrame>
</template>
