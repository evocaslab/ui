<script setup lang="ts">
import { UiAuditLog, useAuditLog, type AuditLogAdapter } from "@evocaslab/ui";

// The server refuses the read; `classifyError` tells a missing right from a plain failure.
const adapter: AuditLogAdapter = { fetch: () => Promise.reject(new Error("403")) };
const log = useAuditLog(adapter, { urlPrefix: "p.", classifyError: () => "forbidden" });
</script>

<template>
  <!-- No right to read: a message and "Try again" replace the table (the `blocked` slot replaces both) -->
  <div data-demo-state="audit-forbidden">
    <UiAuditLog :log="log" label="Activity log of the payroll" />
  </div>
</template>
