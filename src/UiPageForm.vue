<script setup lang="ts">
import { computed, nextTick, ref, useSlots, useTemplateRef, watch } from "vue";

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
 * the focus; else `submit` (the form is not sent to the server). While `busy` the fields are disabled, the form is
 * `aria-busy` and Save says Saving. `save-error` is shown as an alert over the bar.
 * Unsaved changes: pass `model` (the values the form edits; decided when the page is created) and the page asks before a
 * route change, a tab close or Cancel while they differ. The clean state is taken when `status` turns `ready` and when
 * a save ends (`busy` back to false with no `save-error` and no invalid field); `saved()` (exposed) takes it at once,
 * for a page that leaves in the same tick. The question is `DiscardDialog`, which needs Vuetify: without it fill the
 * `discard` slot ({ guard }).
 * Replace the buttons with `save` ({ busy }), `cancel` ({ busy, cancel }) or the whole bar with `actions-bar`
 * ({ busy }). The header's own `actions` slot is separate. Other slots: `footer`, `link`, `loading`, `empty`, `error`,
 * `gone`.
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
    cancelLabel?: string | undefined;
  }
>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; retry: []; submit: []; cancel: [] }>();
const slots = useSlots();
const text = usePageText();
const frame = computed(() => ({
  title: props.title,
  subtitle: props.subtitle,
  crumbs: props.crumbs,
  help: props.help,
  helpKey: props.helpKey,
  status: props.status,
  error: props.error,
  name: props.name,
}));
const passed = computed(() => Object.keys(slots).filter((slot) => ["actions", "footer", "link", "loading", "empty", "error", "gone"].includes(slot)));

const fields = providePageForm(() => props.busy === true);
const form = useTemplateRef<HTMLFormElement>("form");
/** Move to the first field marked invalid, by the shared fields (`aria-invalid`) or by Vuetify. */
function focusInvalid(): boolean {
  const first = form.value?.querySelector<HTMLElement>('[aria-invalid="true"], .v-input--error input, .v-input--error textarea') ?? null;
  first?.focus();
  return first !== null;
}

const guard: FormGuard | undefined = props.model === undefined ? undefined : useFormGuard(() => props.model);
/** Cancel asked about unsaved changes: the answer "Discard" then emits `cancel`. */
const cancelling = ref(false);
const asking: FormGuard | undefined =
  guard === undefined
    ? undefined
    : {
        ...guard,
        discard: () => {
          guard.discard();
          if (cancelling.value) emit("cancel");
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

watch(
  () => props.status,
  (status) => {
    if (status === "ready") guard?.rebase();
  },
  { flush: "post" },
);
watch(
  () => props.busy,
  async (busy, was) => {
    if (was !== true || busy === true) return;
    await nextTick();
    if (!focusInvalid() && props.saveError === undefined) guard?.rebase();
  },
);
defineExpose({ saved: () => guard?.rebase(), focusInvalid });
</script>

<template>
  <PageFrame v-bind="frame" @navigate="emit('navigate', $event)" @retry="emit('retry')">
    <template v-for="slot in passed" :key="slot" #[slot]="scope"><slot :name="slot" v-bind="scope ?? {}" /></template>
    <form ref="form" class="ui-page__form" :aria-busy="busy ? 'true' : undefined" @submit.prevent="submit">
      <fieldset class="ui-page__fields" :disabled="busy">
        <slot />
      </fieldset>
      <p v-if="saveError !== undefined" class="ui-page__save-error" role="alert">{{ saveError }}</p>
      <div class="ui-page__actionbar">
        <slot name="actions-bar" :busy="busy === true">
          <span v-if="guard !== undefined" class="ui-page__unsaved" role="status">{{ guard.dirty.value ? text.unsaved : "" }}</span>
          <slot v-if="noCancel !== true" name="cancel" :busy="busy === true" :cancel="cancel">
            <UiActionButton :disabled="busy === true" :on-click="cancel">{{ cancelLabel ?? text.cancel }}</UiActionButton>
          </slot>
          <slot name="save" :busy="busy === true">
            <UiActionButton type="submit" variant="primary" :busy="busy === true">{{ busy === true ? text.saving : (saveLabel ?? text.save) }}</UiActionButton>
          </slot>
        </slot>
      </div>
    </form>
    <template v-if="asking !== undefined">
      <slot v-if="$slots.discard" name="discard" :guard="asking" />
      <DiscardDialog v-else :guard="asking" />
    </template>
  </PageFrame>
</template>
