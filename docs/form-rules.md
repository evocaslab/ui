# Rules and forms

The shared fields take the `rules` array of a Vuetify input, join a surrounding `<v-form>` and need no Vuetify without
one. Demo page: `field-rules`.

Fields with `rules`: `UiTextField`, `UiSelectField`, `UiMultiSelectField`, `UiNumberField`, `UiDateField`,
`UiPasswordField`, `UiQuantityField`, `UiTimeField`, `UiDateTimeField`, `UiCheckboxField`. A quantity or time field whose own text is no
quantity or time fails the form too.

`UiPageForm` is such a form by itself: a submit runs the rules inside it and focuses the first invalid field, natively
`required` fields included. The browser's own bubble speaks only for a wrong field that has no message of ours.

## Mark a required field

Set `required` on the field, next to its rule: `<UiTextField label="Name" required :rules="[needed]" />`. The label then
shows "(required)" and a screen reader hears it with the field. The library cannot see from a rule that a field is
required. The word is the shell text `fieldRequired`; `""` shows none, for a form that says it once above the fields.

## A rule

A function of the model that returns `true`, a message, or `false` (marked, no message), or a promise of one. The first
failing rule wins. A field inside a form registers only when it has `rules` when it is created: pass `[]` if the rules
come later. `UiNumberField` always registers, because its own text can be wrong. A changed `rules` array does not run by
itself; the next change of the value or `validate()` does.

`error` and `errors` (a server answer) win over the rules' message and make the form invalid. `validate()` resolves to them
while they show, and always answers for the current value.

A field validates when its value changes, and again when it loses focus. One that nobody changed or tried to submit shows
no error when the focus only passes through it, in any mode. `validate-on` of the form, or `validateOn` of the field,
changes that (`blur`, `submit`, `lazy`, `eager`, `invalid-input`).

## Gate a submit

```vue
<script setup lang="ts">
import { ref } from "vue";
import { focusFirstError, UiTextField } from "@evocaslab/ui";
import type { ValidatingForm } from "@evocaslab/ui";

const name = ref("");
const form = ref<ValidatingForm | null>(null);

async function submit(): Promise<void> {
  if ((await form.value?.validate())?.valid !== true) {
    await focusFirstError(form.value);
    return;
  }
  // send
}
</script>

<template>
  <v-form ref="form" @submit.prevent="submit">
    <UiTextField v-model="name" label="Name" :rules="[(value) => value !== '' || 'Required']" />
    <v-btn type="submit">Save</v-btn>
  </v-form>
</template>
```

`v-model` on the form is `null` while a required field is untouched, `false` with an error and `true` when all pass.
`form.reset()` empties the fields; `form.resetValidation()` only forgets the messages. Shared fields and Vuetify inputs
work in the same form, so a form can move one field at a time.

`<v-form disabled>` and `<v-form readonly>` reach every shared field; a field's own
`disabled` or `readonly` attribute, also `false`, wins over the form. A readonly select or multi-select keeps its value
and does not open.

## Without a form

Each field with rules exposes `validate()` (resolves to the failures) and `resetValidation()` through a template ref.
For an input of your own, `useFieldRules`:

```ts
const code = ref("");
const check = useFieldRules(code, [(value) => /^\d{4}$/u.test(value) || "Four digits"]);
// check.error, check.messages, check.invalid, check.validate(), check.resetValidation()
// bind @focusout="check.onFocusout" on the input
```
