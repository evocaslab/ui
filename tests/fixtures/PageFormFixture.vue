<script setup lang="ts">
import { reactive, ref } from "vue";

import { UiCheckboxField, UiPageForm, UiTextField } from "../../src";

/** A `UiPageForm` with one field with rules and one checkbox; the test drives `busy` and the errors. */
const props = defineProps<{ busy?: boolean; saveError?: string; nameError?: string; guarded?: boolean; noCancel?: boolean; saveLabel?: string; cancelLabel?: string; slots?: string[]; initial?: string }>();
const emit = defineEmits<{ submit: []; cancel: [] }>();

const model = reactive({ name: props.initial ?? "", news: false });
const form = ref<{ saved: () => void } | null>(null);
const has = (name: string): boolean => props.slots?.includes(name) === true;
const required = [(value: string): boolean | string => value !== "" || "Name is required"];
defineExpose({ model, form });
</script>

<template>
  <UiPageForm ref="form" title="Edit report" status="ready" :busy="busy" :save-error="saveError" :no-cancel="noCancel" :save-label="saveLabel" :cancel-label="cancelLabel" :model="guarded ? model : undefined" @submit="emit('submit')" @cancel="emit('cancel')">
    <UiCheckboxField v-model="model.news" label="Send news" />
    <UiTextField v-model="model.name" label="Name" name="name" :rules="required" :error="nameError" validate-on="submit" />
    <template v-if="has('save')" #save="{ busy: working }"><button type="submit" class="my-save" :disabled="working">Publish</button></template>
    <template v-if="has('cancel')" #cancel="{ cancel }"><button type="button" class="my-cancel" @click="cancel">Back</button></template>
    <template v-if="has('actions-bar')" #actions-bar><button type="submit" class="my-bar">Go</button></template>
    <template v-if="has('discard')" #discard="{ guard }">
      <div v-if="guard.confirming.value" class="my-discard">
        <button type="button" class="my-leave" @click="guard.discard()">Leave</button>
        <button type="button" class="my-stay" @click="guard.keepEditing()">Stay</button>
      </div>
    </template>
  </UiPageForm>
</template>
