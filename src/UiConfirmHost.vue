<script setup lang="ts">
import { sharedConfirm } from "./shell/confirm";
import type { Confirm } from "./shell/confirm";
import UiConfirmDialog from "./UiConfirmDialog.vue";

/**
 * Mount once near the root of the app (inside `v-app`): it shows the question that `useConfirm().confirm(...)` asks and
 * resolves its promise with the answer. Pass `confirm` (from `createConfirm()`) to use a private instance.
 *
 * Never combine with: a second `UiConfirmHost` for the same `createConfirm()` instance (the question would show twice).
 */
const props = defineProps<{ confirm?: Confirm | undefined }>();
const store = props.confirm ?? sharedConfirm();
</script>

<template>
  <UiConfirmDialog
    :model-value="store.state.open"
    v-bind="store.state.request"
    @confirm="store.answer(true)"
    @cancel="store.answer(false)"
  />
</template>
