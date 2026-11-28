<script setup lang="ts">
import { useRoute } from "vue-router";

const route = useRoute();
</script>

<template>
  <h1 class="text-headline-large mb-2">Page not found</h1>
  <p class="mb-4">
    There is no demo page at <code>{{ route.fullPath }}</code
    >.
  </p>
  <v-btn to="/" variant="outlined" min-height="44">All components</v-btn>
</template>
