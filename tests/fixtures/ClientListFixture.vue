<script setup lang="ts">
// A client list with a request state, for tests: the template infers the row type, so no cast is needed.
import type { Ref } from "vue";

import { UiListView, useClientList, type List, type ListDefinition } from "../../src";

interface Row {
  id: string;
  amount: number;
}

const props = defineProps<{
  definition: ListDefinition<Row>;
  rows: Ref<readonly Row[]>;
  loading: Ref<boolean>;
  error: Ref<unknown>;
}>();
const emit = defineEmits<{ retry: []; list: [list: List<Row>] }>();
const list = useClientList(props.definition, props.rows, { loading: props.loading, error: props.error });
emit("list", list);
</script>

<template>
  <UiListView :list="list" label="Rows" @retry="emit('retry')" />
</template>
