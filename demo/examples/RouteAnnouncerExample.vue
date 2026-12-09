<script setup lang="ts">
import { ref } from "vue";
import { RouteAnnouncer } from "@evocaslab/ui";

import LiveReadout from "../src/LiveReadout.vue";

// In an app: `route.path` and the translated, formatted page title.
const path = ref("/orders");
const title = ref("Orders");
</script>

<template>
  <LiveReadout>
    <RouteAnnouncer :path="path" :title="title" />
  </LiveReadout>
  <button type="button" @click="(path = '/customers'), (title = 'Customers')">Go to Customers</button>
  <button type="button" @click="(path = '/reports'), (title = '')">Go to Reports (title still loading)</button>
  <button type="button" @click="title = 'Reports'">Title loaded</button>
  <button type="button" @click="title = 'Reports (3)'">Change title only (not announced)</button>
</template>
