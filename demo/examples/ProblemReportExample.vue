<script setup lang="ts">
import { ref } from "vue";

import { UiProblemReport, canReportProblem } from "@evocaslab/ui";
import type { ProblemReport, ProblemReportReceipt } from "@evocaslab/ui";

const open = ref(false);
const sendWorks = ref(true);
const sent = ref("");

// The app sends the report its own way; here it only pretends to.
async function submit(report: ProblemReport): Promise<ProblemReportReceipt> {
  if (!sendWorks.value) throw new Error("the server is down");
  sent.value = `${report.fields.length} details, ${report.text.length} characters`;
  return Promise.resolve({ id: "R-1042" });
}
</script>

<template>
  <label><input v-model="sendWorks" type="checkbox" /> sending works</label>
  <p>
    <button v-if="canReportProblem(submit, undefined)" type="button" @click="open = true">Report a problem</button>
  </p>
  <p v-if="sent">Last sent: {{ sent }}</p>
  <UiProblemReport
    v-model="open"
    :submit="submit"
    issue-url="https://github.com/example/app/issues/new"
    :report="{
      app: 'Demo app',
      version: '1.2.3',
      build: 'abc1234',
      page: { id: '/orders', title: 'Orders', query: { view: 'board', token: 'abc' }, allowedKeys: ['view'] },
      user: { id: 'u-17', name: 'Ada', role: 'staff' },
      errors: [{ message: 'Could not save the order (token=abcdef)' }],
    }"
  />
</template>
