<script setup lang="ts">
import { ref } from "vue";

import { defineList, type List, type Pins, UiPageList, useClientList } from "../../src";

interface Task {
  id: string;
  title: string;
  status: string;
}

/** The list page of `tests/pinnedPages.test.ts`; `ready` hands the test its list. */
const props = defineProps<{ pins: Pins; ready: (list: List<Task>) => void }>();

const definition = defineList<Task>({
  id: "test.tasks",
  rowId: (task) => task.id,
  columns: [{ key: "title", label: "Title", pinned: true }],
  filters: [{ key: "status", label: "Status", kind: "select", options: [{ value: "open", label: "Open" }, { value: "done", label: "Done" }] }],
});
const tasks = ref<Task[]>([
  { id: "1", title: "Paint the fence", status: "open" },
  { id: "2", title: "Order paint", status: "done" },
]);
const list = useClientList(definition, tasks);
props.ready(list);
</script>

<template>
  <UiPageList title="Tasks" :list="list" :pins="pins" pin="tasks" />
</template>
