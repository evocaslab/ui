<script setup lang="ts">
import { ref } from "vue";

import { UiPageDetail, UiPageList } from "@evocaslab/ui";

const loaded = ref(false);
</script>

<template>
  <!-- The same templates while there is nothing to show yet: only `status` differs -->
  <div data-demo-state="page-loading">
    <UiPageDetail title="Invoice 12" status="loading" name="invoice" />
  </div>
  <div data-demo-state="page-empty">
    <UiPageList title="Invoices" status="empty" name="invoices" />
  </div>
  <div data-demo-state="page-error">
    <UiPageList title="Payments" :status="loaded ? 'ready' : 'error'" name="payments" error="The payment service did not answer." @retry="loaded = true">
      <ul><li>Payment 1</li></ul>
    </UiPageList>
  </div>
  <div data-demo-state="page-gone">
    <UiPageDetail title="Invoice 9" status="gone" name="invoice" />
  </div>
</template>
