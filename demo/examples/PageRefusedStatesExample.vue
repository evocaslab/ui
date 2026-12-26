<script setup lang="ts">
import { ref } from "vue";

import { UiPageForm, UiPageReading, UiSettingsCard, UiTextField } from "@evocaslab/ui";

const workshop = ref("Corner bikes");
const reloaded = ref(false);
</script>

<template>
  <!-- The server refused the save: the typed value stays and `save-error` says why -->
  <div data-demo-state="page-save-error">
    <UiPageForm
      title="Workshop name"
      status="ready"
      save-label="Save the name"
      cancel-label="Keep the old name"
      save-error="Another workshop already has this name."
    >
      <UiTextField v-model="workshop" label="Workshop" />
    </UiPageForm>
  </div>

  <!-- A reading page before there is a text to show -->
  <div data-demo-state="reading-loading">
    <UiPageReading title="Oil the chain" status="loading" name="guide" />
  </div>
  <div data-demo-state="reading-empty">
    <UiPageReading title="Store a bike for the winter" status="empty" name="guide" />
  </div>
  <div data-demo-state="reading-error">
    <UiPageReading title="Pump a tyre" :status="reloaded ? 'ready' : 'error'" name="guide" error="The guide service did not answer." @retry="reloaded = true">
      <p>Check the pressure printed on the side of the tyre.</p>
    </UiPageReading>
  </div>

  <!-- An explicit card while its secret is being saved: Save is off -->
  <div data-demo-state="settings-saving">
    <h2>A card while it saves</h2>
    <UiSettingsCard title="Change the recovery address" mode="explicit" status="saving">
      <p>backup@example.com</p>
    </UiSettingsCard>
  </div>
</template>
