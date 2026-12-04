<script setup lang="ts">
import { ref } from "vue";

import { UiErrorSnack, UiProblemReport, problemReportAvailable, useShortcuts } from "@evocaslab/ui";
import type { ProblemReport, ProblemReportError, ProblemReportSource } from "@evocaslab/ui";

const open = ref(false);
const snack = ref("");
const failNext = ref(false);
const sentText = ref("Nothing sent yet.");
const errors = ref<ProblemReportError[]>([{ message: "GET /api/orders failed: 500 (token=abc123def456)", at: Date.parse("2026-11-01T09:58:00Z") }]);

// The app gives what it knows; the browser fields are read from the page. Only `view` of the query may appear.
const source = ref<ProblemReportSource>({
  app: "Orders",
  version: "1.4.2",
  build: "a1b2c3d",
  page: { path: "/orders/42", query: { view: "board", search: "private text" }, title: "Order 42" },
  allowedQueryKeys: ["view"],
  user: { id: "u-17", name: "Dana", role: "manager" },
  errors: errors.value,
});

// The library never posts: this callback is the app's own (a backlog item, a ticket, a GitHub issue).
async function submit(report: ProblemReport): Promise<{ id: string }> {
  await new Promise((done) => setTimeout(done, 400));
  if (failNext.value) throw new Error("server said no");
  sentText.value = `Sent ${report.fields.length} fields and ${report.errors.length} errors.`;
  return { id: "R-1042" };
}

const entry = problemReportAvailable({ submit, issueUrl: undefined });
useShortcuts([{ id: "report-problem", label: "Report a problem", group: "Help", keys: "alt+shift+r", run: () => void (open.value = true) }]);

function report(message: string): void {
  source.value = { ...source.value, errors: [...errors.value, { message, ticked: true }] };
  open.value = true;
}
</script>

<template>
  <button v-if="entry" type="button" class="ui-btn" @click="open = true">Report a problem</button>
  <button type="button" class="ui-btn" @click="snack = 'The order could not be saved.'">Cause an error</button>
  <label><input v-model="failNext" type="checkbox" /> make the next send fail</label>
  <p>{{ sentText }} Shortcut: Alt+Shift+R.</p>
  <UiProblemReport v-model="open" :source="source" :submit="submit" issue-url="https://github.com/example/orders/issues/new" />
  <UiErrorSnack v-model="snack" reportable @report="report" />
</template>
