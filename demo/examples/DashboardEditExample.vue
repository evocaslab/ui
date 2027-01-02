<script setup lang="ts">
import { browserDashboardStore, UiDashboard, UiPageBlock, UiStatCard, useDashboard, type DashboardDefinition, type DashboardPeriod } from "@evocaslab/ui";

const definition: DashboardDefinition = {
  id: "demo-editable",
  widgets: [
    { id: "orders", title: "Orders", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "returns", title: "Returns", kind: "figure", sizes: ["s", "m"], size: "s" },
    { id: "delivery", title: "Delivery", kind: "block", sizes: ["m", "l", "full"], size: "l" },
    { id: "team", title: "Team", kind: "block", sizes: ["m", "l"], size: "m" },
    { id: "ideas", title: "Ideas", kind: "block", sizes: ["m", "full"], size: "m", hidden: true },
  ],
  // One period and comparison for every widget, kept in the address and with a saved dashboard.
  controls: { period: "last-30d" },
};
// The default store, named here: saved dashboards stay in this browser; an app passes its own to keep them on a server.
const dashboard = useDashboard(definition, { store: browserDashboardStore() });

/** An app asks its server for these days; the example only names them. */
function days(period: DashboardPeriod | undefined): string {
  if (period === undefined) return "";
  const compared = period.compare === undefined ? "" : `, against ${period.compare.from} – ${period.compare.to}`;
  return `${period.from} – ${period.to}${compared}`;
}
</script>

<template>
  <UiDashboard :definition="definition" :dashboard="dashboard" label="My shop">
    <template #orders="{ period }"><UiStatCard label="Orders" :value="18" :note="days(period)" /></template>
    <template #returns="{ period }"><UiStatCard label="Returns" :value="2" :note="days(period)" /></template>
    <template #delivery><UiPageBlock title="Delivery">The delivery van is back on Monday.</UiPageBlock></template>
    <template #team><UiPageBlock title="Team">Two people are on holiday.</UiPageBlock></template>
    <template #ideas><UiPageBlock title="Ideas">A second packing table.</UiPageBlock></template>
  </UiDashboard>
</template>
