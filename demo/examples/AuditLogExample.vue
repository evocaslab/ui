<script setup lang="ts">
import { UiAuditLog, useAuditLog, type AuditEntry, type AuditFacetKey, type AuditLogAdapter } from "@evocaslab/ui";

// A fake in-memory adapter: 30 entries, one every 5 hours back from 2026-11-01 10:00 UTC, 4 per page.
const people = [
  { id: "u1", label: "Olena Bondar" },
  { id: "u2", label: "Taras Melnyk" },
  { id: "u3", label: "Iryna Koval" },
];
const actions = ["invoice.create", "invoice.approve", "client.update", "client.delete"];
const all: AuditEntry[] = Array.from({ length: 30 }, (_, index) => {
  const action = actions[index % actions.length] ?? "invoice.create";
  const type = action.split(".")[0] ?? "invoice";
  return {
    id: `e${String(index + 1)}`,
    at: new Date(Date.UTC(2026, 10, 1, 10) - index * 5 * 3_600_000).toISOString(),
    actor: people[index % people.length] ?? { id: "u1", label: "Olena Bondar" },
    action,
    entity: { type, id: String(100 + (index % 7)), label: type === "invoice" ? `INV-${String(100 + (index % 7))}` : `Client ${String(index % 7)}` },
    ...(index % 3 === 0 ? {} : { details: index % 2 === 0 ? "Changed through the bulk import." : { field: "status", from: "draft", to: "sent" } }),
  };
});

const fieldOf = (row: AuditEntry, key: AuditFacetKey): string => (key === "actor" ? row.actor.id : key === "action" ? row.action : row.entity.type);

const adapter: AuditLogAdapter = {
  fetch: async ({ q, filters, exclude, from, to, cursor, limit }) => {
    const day = (row: AuditEntry): string => row.at.slice(0, 10);
    const keep = (row: AuditEntry, skip?: AuditFacetKey): boolean =>
      (["actor", "action", "entityType"] as const).every(
        (key) => key === skip || ((filters[key].length === 0 || filters[key].includes(fieldOf(row, key))) && !exclude[key].includes(fieldOf(row, key))),
      ) &&
      (from === undefined || day(row) >= from) &&
      (to === undefined || day(row) <= to) &&
      row.entity.label.toLowerCase().includes(q.toLowerCase());
    const facet = (key: AuditFacetKey) => {
      const counts = new Map<string, { label: string; count: number }>();
      for (const row of all.filter((candidate) => keep(candidate, key))) {
        const value = fieldOf(row, key);
        counts.set(value, { label: key === "actor" ? row.actor.label : value, count: (counts.get(value)?.count ?? 0) + 1 });
      }
      return [...counts].map(([value, { label, count }]) => ({ value, label, count }));
    };
    const matching = all.filter((row) => keep(row));
    const start = cursor === null ? 0 : Number(cursor);
    const end = start + limit;
    return Promise.resolve({
      rows: matching.slice(start, end),
      facets: { actor: facet("actor"), action: facet("action"), entityType: facet("entityType") },
      next: end < matching.length ? String(end) : null,
    });
  },
  // From the app's i18n: a map here, a function such as `(key) => t(`audit.${key}`)` works too.
  actionLabel: { "invoice.create": "Created", "invoice.approve": "Approved", "client.update": "Updated", "client.delete": "Deleted" },
  entityTypeLabel: (type) => (type === "invoice" ? "Invoice" : "Client"),
  // A deleted client has no page: its label shows as plain text.
  itemHref: (type, id) => (type === "client" && id === "103" ? undefined : `#/${type}s/${id}`),
};

const log = useAuditLog(adapter, { timeZone: "Europe/Kyiv", locale: "en-GB", pageSize: 4 });
</script>

<template>
  <UiAuditLog :log="log" label="Activity log" />
</template>
