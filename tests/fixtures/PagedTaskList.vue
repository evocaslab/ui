<script setup lang="ts">
import { ref } from "vue";

import { UiListPaging, useList, type List, type ListDefinition } from "../../src";

/** A `useList` with `UiListPaging` under it, for tests that need the list's real paging (B-261126-list-url-page-size). */
interface Task {
  id: string;
}

const props = defineProps<{ definition: ListDefinition<Task> }>();
const list: List<Task> = useList(props.definition, { rows: ref([]), total: ref(500), loading: ref(false), error: ref(null) });
defineExpose({ list });
</script>

<template>
  <UiListPaging :list="list" />
</template>
