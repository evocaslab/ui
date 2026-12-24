<script setup lang="ts">
import { computed, reactive, ref, shallowRef } from "vue";

import { UiCheckboxField, UiPageForm, UiTextField } from "../../src";
import type { PageDetailStatus } from "../../src";

/**
 * A `UiPageForm` with one field with rules and one checkbox; the test drives `busy`, `status` and the errors. `guarded`
 * passes `model`; with `late` it is undefined until `arrive()`, as data from a query. `resets` puts the values back on
 * `cancel`.
 */
const props = defineProps<{ busy?: boolean; status?: PageDetailStatus; saveError?: string; nameError?: string; guarded?: boolean; late?: boolean; resets?: boolean; noCancel?: boolean; saveLabel?: string; savingLabel?: string; cancelLabel?: string; novalidate?: boolean; formLabel?: string; slots?: string[]; initial?: string }>();
const emit = defineEmits<{ submit: []; cancel: [] }>();

const model = reactive({ name: props.initial ?? "", news: false });
const data = shallowRef<typeof model>();
const modelProps = computed(() => (props.guarded ? { model: props.late ? data.value : model } : {}));
const form = ref<{ saved: () => void } | null>(null);
const has = (name: string): boolean => props.slots?.includes(name) === true;
const required = [(value: string): boolean | string => value !== "" || "Name is required"];
function arrive(name: string): void {
  model.name = name;
  data.value = model;
}
function cancel(): void {
  if (props.resets) model.name = props.initial ?? "";
  emit("cancel");
}
defineExpose({ model, form, arrive });
</script>

<template>
  <UiPageForm ref="form" title="Edit report" :status="status ?? 'ready'" :busy="busy" :save-error="saveError" :no-cancel="noCancel" :save-label="saveLabel" :saving-label="savingLabel" :cancel-label="cancelLabel" :novalidate="novalidate" :form-label="formLabel" v-bind="modelProps" @submit="emit('submit')" @cancel="cancel">
    <UiCheckboxField v-model="model.news" label="Send news" />
    <UiTextField v-model="model.name" label="Name" name="name" :rules="required" :error="nameError" validate-on="submit" />
    <template v-if="has('save')" #save="{ busy: working }"><button type="submit" class="my-save" :disabled="working">Publish</button></template>
    <template v-if="has('cancel')" #cancel="{ cancel: leave }"><button type="button" class="my-cancel" @click="leave">Back</button></template>
    <template v-if="has('actions-bar')" #actions-bar><button type="submit" class="my-bar">Go</button></template>
    <template v-if="has('discard')" #discard="{ guard }">
      <div v-if="guard.confirming.value" class="my-discard">
        <button type="button" class="my-leave" @click="guard.discard()">Leave</button>
        <button type="button" class="my-stay" @click="guard.keepEditing()">Stay</button>
      </div>
    </template>
  </UiPageForm>
</template>
