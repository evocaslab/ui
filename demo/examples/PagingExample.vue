<script setup lang="ts">
import { computed, ref } from "vue";
import { pageCount, pageOffset } from "@evocaslab/ui";

const rows = Array.from({ length: 53 }, (_, index) => `Row ${String(index + 1)}`);
const size = 10;
const page = ref(1);
const pages = computed(() => pageCount(rows.length, size));
const visible = computed(() => rows.slice(pageOffset(page.value, size), pageOffset(page.value, size) + size));
</script>

<template>
  <ul>
    <li v-for="row in visible" :key="row">{{ row }}</li>
  </ul>
  <nav aria-label="Pages">
    <button type="button" :disabled="page <= 1" @click="page--">Previous</button>
    <button
      v-for="n in pages"
      :key="n"
      type="button"
      :aria-current="n === page ? 'page' : undefined"
      @click="page = n"
    >
      {{ n }}
    </button>
    <button type="button" :disabled="page >= pages" @click="page++">Next</button>
  </nav>
  <p>{{ rows.length }} rows, {{ pages }} pages, offset {{ pageOffset(page, size) }}</p>
</template>
