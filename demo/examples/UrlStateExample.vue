<script setup lang="ts">
import { useUrlState } from "@evocaslab/ui";
import { useRoute, type LocationQuery } from "vue-router";

const route = useRoute();

// Read the query defensively (a hand-edited URL is untrusted); leave defaults out of the URL.
const state = useUrlState(
  (query: LocationQuery) => ({
    page: Math.max(1, Number(query.page) || 1),
    q: typeof query.q === "string" ? query.q : "",
  }),
  (s) => ({ ...(s.page > 1 ? { page: String(s.page) } : {}), ...(s.q === "" ? {} : { q: s.q }) }),
  ["q"],
);
</script>

<template>
  <label>Search <input class="demo-input" v-model="state.q" type="search" /></label>
  <button type="button" @click="state.page++">Next page (page {{ state.page }})</button>
  <p>Filters reset the page to 1. Query now: <code>{{ JSON.stringify(route.query) }}</code></p>
  <p>Try the browser's Back and Forward buttons, or reload.</p>
</template>
