<script setup lang="ts">
import { ref } from "vue";

import { defineList, UiListToolbar, UiListView, UserFacingError, useList, type BulkResult } from "@evocaslab/ui";

import { demoData } from "../data";

interface Order {
  id: string;
  customer: string;
  city: string;
  status: string;
  paid: boolean;
  total: number;
}

const STATUSES = [
  { value: "new", label: "New" },
  { value: "packed", label: "Packed" },
  { value: "sent", label: "Sent" },
];
// 12 orders from the demo's data: O-001 to O-012 in Kyiv, Lviv and Odesa.
const rows = ref<Order[]>([...demoData.orders]);

/** The page's save: replace the row (a real page sends it to the server). An empty name is refused with a reason. */
function update(row: Order, patch: Partial<Order>): Promise<void> {
  if (patch.customer?.trim() === "") return Promise.reject(new UserFacingError("The customer needs a name."));
  rows.value = rows.value.map((candidate) => (candidate.id === row.id ? { ...candidate, ...patch } : candidate));
  return Promise.resolve();
}

/** Mark the selected orders sent; an unpaid one fails with its reason. Undo puts the done ones back. */
let lastSent: { id: string; status: string }[] = [];
function markSent(ids: readonly string[]): BulkResult {
  const failed: { id: string; reason: string }[] = [];
  lastSent = [];
  for (const row of rows.value.filter((candidate) => ids.includes(candidate.id))) {
    if (row.paid) lastSent.push({ id: row.id, status: row.status });
    else failed.push({ id: row.id, reason: "Not paid yet" });
  }
  rows.value = rows.value.map((row) => (lastSent.some((sent) => sent.id === row.id) ? { ...row, status: "sent" } : row));
  return { done: lastSent.length, failed };
}

const definition = defineList<Order>({
  id: "demo.orders-group-edit",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Order", pinned: true },
    { key: "customer", label: "Customer", edit: { kind: "text", save: (row, value) => update(row, { customer: value }) } },
    { key: "city", label: "City" },
    {
      key: "status",
      label: "Status",
      value: (row) => STATUSES.find((status) => status.value === row.status)?.label ?? row.status,
      edit: { kind: "enum", options: STATUSES, value: (row) => row.status, save: (row, value) => update(row, { status: value }) },
    },
    { key: "paid", label: "Paid", value: (row) => (row.paid ? "Yes" : "No"), edit: { kind: "boolean", save: (row, value) => update(row, { paid: value }) } },
    { key: "total", label: "Total", value: (row) => `${String(row.total)} UAH` },
  ],
  // Group by City or Status from the View menu; each group's header shows its row count and this subtotal.
  groupBy: ["city", "status"],
  groupSummary: (members) => `Sum ${String(members.reduce((sum, row) => sum + row.total, 0))} UAH`,
  bulkActions: [
    {
      key: "send",
      label: "Mark sent",
      run: (target) => markSent(target.mode === "ids" ? target.ids : rows.value.map((row) => row.id)),
      undo: () => {
        rows.value = rows.value.map((row) => ({ ...row, status: lastSent.find((sent) => sent.id === row.id)?.status ?? row.status }));
      },
    },
  ],
});

const list = useList(definition, { rows, total: ref(rows.value.length) });
</script>

<template>
  <div>
    <UiListToolbar :list="list" />
    <UiListView :list="list" label="Orders" />
  </div>
</template>
