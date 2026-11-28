<script setup lang="ts">
import { computed, ref } from "vue";

import { UiAvatar, UiSelectionBar } from "@evocaslab/ui";

const TOTAL = 42;
const PAGE = 10;
const picked = ref(0);
const matching = ref(false);
const page = computed(() => (picked.value === 0 ? "none" : picked.value >= PAGE ? "all" : "some"));
const count = computed(() => (matching.value ? TOTAL : picked.value));
const star = "M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z";
</script>

<template>
  <UiSelectionBar
    :page="page"
    :count="count"
    :total="TOTAL"
    :page-size="PAGE"
    :matching="matching"
    hint="Select several"
    @select-page="picked = PAGE"
    @deselect-page="picked = 0"
    @select-matching="matching = true"
    @clear="((picked = 0), (matching = false))"
  >
    <button type="button" class="ui-btn">Archive</button>
  </UiSelectionBar>
  <p style="display: flex; align-items: center; gap: 0.75rem">
    <UiAvatar label="Alex Kim" initials="AK" color="#1d4ed8" :badge="star" badge-label="starred" />
    <UiAvatar label="Sam Lee" initials="SL" color="#7c2d12" icon-url="/missing.png" />
  </p>
</template>
