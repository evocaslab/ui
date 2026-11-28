<script setup lang="ts">
import { provide, ref } from "vue";
import { DiscardDialog, unsavedLeaveKey, useFormGuard, type LeaveHandler } from "@evocaslab/ui";

// Any router: provide a registrar that calls the handler from its "before leaving" hook. This demo has no real
// route, so a button plays the router.
let beforeLeave: LeaveHandler | undefined;
provide(unsavedLeaveKey, (handler) => {
  beforeLeave = handler;
});

const text = ref("");
const guard = useFormGuard(() => text.value);
const left = ref(false);

function leave(): void {
  // true: let the page go; false: blocked, and `resume` runs after "Discard".
  if (beforeLeave?.(() => (left.value = true)) === true) left.value = true;
}
</script>

<template>
  <v-text-field v-model="text" label="Type something" />
  <button type="button" @click="leave">Simulate a route change</button>
  <p>{{ left ? "Left the page." : "Still here." }}</p>
  <DiscardDialog :guard="guard" />
</template>
