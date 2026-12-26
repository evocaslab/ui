<script setup lang="ts">
import { reactive, ref } from "vue";
import { focusFirstError, UiDateField, UiMultiSelectField, UiNumberField, UiSelectField, UiTextField, useFieldRules } from "@evocaslab/ui";
import type { UiFieldRule, ValidatingForm } from "@evocaslab/ui";

const order = reactive({ name: "", unit: "" as "" | "g" | "pcs", guests: null as number | null, day: "", tags: [] as string[] });
const required: UiFieldRule<string> = (value) => value !== "" || "Required";
const atLeastOne: UiFieldRule<number | null> = (value) => (value !== null && value > 0) || "At least 1";
const someTag: UiFieldRule<string[]> = (value) => value.length > 0 || "Pick at least one";

const form = ref<(ValidatingForm & { reset: () => void }) | null>(null);
const valid = ref<boolean | null>(null);
const sent = ref("");

/** Gate the submit: run every rule, then either send or move to the first wrong field. */
async function submit(): Promise<void> {
  const result = await form.value?.validate();
  if (result?.valid !== true) {
    sent.value = "";
    await focusFirstError(form.value);
    return;
  }
  sent.value = `Sent: ${order.name}`;
}

// Without a form: the same rules on a plain input.
const code = ref("");
const check = useFieldRules(code, [required, (value) => /^\d{4}$/u.test(value) || "Four digits"]);
</script>

<template>
  <v-form ref="form" v-model="valid" data-demo-state="field-rules-form" style="display: grid; gap: 1rem; max-width: 28rem" @submit.prevent="submit">
    <UiTextField v-model="order.name" label="Name" required :rules="[required]" />
    <UiSelectField v-model="order.unit" label="Unit" placeholder="Choose a unit" required :options="[{ value: 'g', title: 'Grams' }, { value: 'pcs', title: 'Pieces' }]" :rules="[(value) => value !== '' || 'Pick a unit']" />
    <UiNumberField v-model="order.guests" label="Guests" :min="0" :decimals="0" required :rules="[atLeastOne]" />
    <UiDateField v-model="order.day" label="Day" required :rules="[required]" />
    <UiMultiSelectField v-model="order.tags" label="Tags" required :options="[{ value: 'new', title: 'New' }, { value: 'cold', title: 'Keep cold' }]" :rules="[someTag]" />
    <div style="display: flex; flex-wrap: wrap; gap: 0.5rem">
      <v-btn type="submit" color="primary">Send</v-btn>
      <v-btn variant="text" @click="form?.reset()">Reset</v-btn>
    </div>
    <p role="status">{{ sent || (valid === true ? "Ready to send" : valid === false ? "Fix the marked fields" : "Not checked yet") }}</p>
  </v-form>

  <p>
    <label>Door code <input class="demo-input" v-model="code" inputmode="numeric" :aria-invalid="check.invalid.value" aria-describedby="door-code-error" @focusout="check.onFocusout" /></label>
    <span id="door-code-error"> {{ check.error.value }}</span>
    <button type="button" @click="check.validate()">Check</button>
  </p>
</template>
