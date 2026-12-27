<script setup lang="ts">
import "./shownOnceLink.css";
import UiCopyButton from "./UiCopyButton.vue";
import UiTextField from "./UiTextField.vue";

/**
 * A secret link or code the server gives only once (an invitation, a password reset): a read-only field named by `label`
 * that selects itself on focus, a copy button, and `note` (who it works for, until when, that it is shown only now),
 * read with the field. A refused clipboard is said next to the button, and the selected field can still be copied by
 * hand. All words come from the app. The component keeps nothing: drop `value` when the dialog closes. `copyText` shows
 * words next to the copy icon.
 *
 * Use instead of: a text field and a copy button assembled in the app for a link shown once.
 */
defineProps<{ value: string; label: string; note: string; copyText?: string | undefined }>();
const emit = defineEmits<{ copied: []; failed: [] }>();

function selectAll(event: FocusEvent): void {
  if (event.target instanceof HTMLInputElement) event.target.select();
}
</script>

<template>
  <div class="ui-shown-once" @focusin="selectAll">
    <UiTextField :model-value="value" :label="label" :hint="note" icon="none" readonly autocomplete="off" spellcheck="false">
      <template #end>
        <UiCopyButton :value="value" :label="label" v-bind="copyText === undefined ? {} : { text: copyText }" show-error @copied="emit('copied')" @failed="emit('failed')" />
      </template>
    </UiTextField>
  </div>
</template>
