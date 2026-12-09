<script setup lang="ts">
import { computed, ref, watchEffect } from "vue";

import { defineList, toCsv, UiListExport, useList, type ExportAdapter, type ExportJobStatus, type ListQuery } from "@evocaslab/ui";

interface Order {
  id: string;
  customer: string;
  status: string;
}

const all: Order[] = Array.from({ length: 5400 }, (_, index) => ({
  id: String(index + 1).padStart(5, "0"),
  customer: `Customer ${String((index % 97) + 1)}`,
  status: index % 4 === 0 ? "late" : "paid",
}));

const definition = defineList<Order>({
  id: "demo.orders-export",
  rowId: (row) => row.id,
  pageSize: 100,
  columns: [
    { key: "id", label: "Order", pinned: true },
    { key: "customer", label: "Customer" },
    { key: "status", label: "Status" },
  ],
  filters: [
    {
      key: "status",
      label: "Status",
      kind: "select",
      options: [
        { value: "late", label: "Late" },
        { value: "paid", label: "Paid" },
      ],
    },
  ],
});

function matching(query: ListQuery): Order[] {
  const wanted = query.filters["status"];
  return all.filter((row) => wanted === undefined || wanted.includes(row.status));
}

// The fake worker: a job id holds its start time, row count and whether it fails, so its status is worked out from the
// clock and survives a reload like a real server job. It writes 600 rows a second after a 1 s queue.
const failNext = ref(false);
const CANCELLED = "demo.export.cancelled";
const byKey = new Map<string, string>();

function fakeStatus(jobId: string): ExportJobStatus {
  const [, started = "0", rows = "0", fails = "0", filter = ""] = jobId.split(":");
  const total = Number(rows);
  const elapsed = Date.now() - Number(started);
  const done = Math.min(total, Math.max(0, Math.floor((elapsed - 1000) / 1000) * 600));
  if (localStorage.getItem(CANCELLED)?.split(",").includes(jobId) === true) return { state: "cancelled", done, total };
  if (fails === "1" && done >= total / 2) return { state: "failed", done, total, error: "E_STORAGE_FULL" };
  if (elapsed < 1000) return { state: "queued", done: 0, total };
  if (done < total) return { state: "running", done, total };
  const csv = toCsv(definition.columns, matching({ page: 1, q: "", sort: null, filters: filter === "" ? {} : { status: [filter] } }));
  return { state: "done", done, total, url: `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`, expiresAt: new Date(Number(started) + 86_400_000).toISOString() };
}

const adapter: ExportAdapter = {
  estimate: async (query) => ({ count: matching(query).length, limit: 5000 }),
  start: async ({ query, idempotencyKey }) => {
    const known = byKey.get(idempotencyKey);
    if (known !== undefined) return { jobId: known };
    const jobId = ["job", String(Date.now()), String(matching(query).length), failNext.value ? "1" : "0", query.filters["status"]?.[0] ?? ""].join(":");
    byKey.set(idempotencyKey, jobId);
    failNext.value = false;
    return { jobId };
  },
  status: async (jobId) => fakeStatus(jobId),
  cancel: async (jobId) => {
    localStorage.setItem(CANCELLED, [localStorage.getItem(CANCELLED) ?? "", jobId].join(","));
  },
};

const rows = ref<readonly Order[]>([]);
const total = ref(0);
const list = useList(
  definition,
  { rows, total, fetchPage: async (query) => matching(query).slice((query.page - 1) * 100, query.page * 100) },
  { exportAdapter: adapter, exportInlineLimit: 2000 },
);
const found = computed(() => matching(list.query));
watchEffect(() => {
  rows.value = found.value.slice(0, 5);
  total.value = found.value.length;
});
</script>

<template>
  <div>
    <p>
      {{ total }} orders match (limit 5000, built in the browser up to 2000).
      <button type="button" @click="list.setFilter('status', ['late'])">Late only (1350: browser)</button>
      <button type="button" @click="list.setFilter('status', ['paid'])">Paid only (4050: server job)</button>
      <button type="button" @click="list.setFilter('status', [])">All (5400: over the limit)</button>
    </p>
    <label><input v-model="failNext" type="checkbox" /> Make the next server job fail</label>
    <UiListExport :list="list" />
    <p>Start a server job, then reload the page: the Exports menu still follows it.</p>
  </div>
</template>
