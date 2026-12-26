<script setup lang="ts">
import { UiBusyOverlay, createBusy, useBusy } from "@evocaslab/ui";

// The page-wide counter: any code can track its requests, one indicator shows them all.
const page = useBusy();
// A counter of its own for one region, paired with UiBusyOverlay.
const region = createBusy({ delay: 300, minHold: 500 });

function wait(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(done, ms));
}
</script>

<template>
  <div style="display: grid; gap: 1rem; max-width: 32rem">
    <p>Fast work (100 ms) never shows the overlay; slow work (1.5 s) shows it after 300 ms and holds it at least 500 ms.</p>
    <UiBusyOverlay :busy="region.busy.value">
      <p>A region that saves.</p>
      <div style="display: flex; flex-wrap: wrap; gap: 0.5rem">
        <button type="button" class="ui-btn" @click="region.track(wait(100))">Fast save</button>
        <button type="button" class="ui-btn" @click="region.track(wait(1500))">Slow save</button>
      </div>
    </UiBusyOverlay>
    <div data-demo-state="busy-overlay-idle">
      <UiBusyOverlay :busy="false"><p>Idle: the content is live.</p></UiBusyOverlay>
    </div>
    <div data-demo-state="busy-overlay-busy">
      <UiBusyOverlay :busy="true" label="Saving…"><p>Busy: the content is inert.</p></UiBusyOverlay>
    </div>
    <button type="button" class="ui-btn" @click="page.track(wait(1500))">Page-wide request</button>
    <p role="status">Page busy: {{ page.busy.value ? "yes" : "no" }} ({{ page.pending.value }} in flight)</p>
  </div>
</template>
