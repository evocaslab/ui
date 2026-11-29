<script setup lang="ts">
import { computed, ref } from "vue";
import { createActivityLog, UiActivityLog, UiStatusBar } from "@evocaslab/ui";
import type { StatusBarItem } from "@evocaslab/ui";

// In a real app: one log for the whole app, fed by the code that connects, fetches and retries.
const log = createActivityLog();
const start = Date.UTC(2026, 10, 29, 9, 0, 0);
log.push({ level: "info", source: "Connection", message: "Connecting to the server", time: start });
log.push({ level: "error", source: "Login", message: "Could not sign in", detail: "auth: TOKEN_EXPIRED 401", time: start + 4000 });
const connection = ref<StatusBarItem>({ id: "conn", label: "Connection", value: "Offline", tone: "neutral" });
const announcement = ref("");
const alert = ref("");
const logOpen = ref(true);

const items = computed<StatusBarItem[]>(() => [connection.value, { id: "errors", label: "Errors", value: String(log.openErrors.length), tone: log.openErrors.length > 0 ? "error" : "ok" }]);

function connect(): void {
  connection.value = { ...connection.value, value: "Online", tone: "ok" };
  log.push({ level: "success", source: "Connection", message: "Connected to the server" });
  announcement.value = "Connected to the server";
}
function retry(): void {
  connection.value = { ...connection.value, value: "Retrying in 5 s", tone: "busy" };
  log.push({ level: "warning", source: "Connection", message: "No reply, retrying in 5 seconds", detail: "timeout after 10000 ms" });
  announcement.value = "No reply, retrying in 5 seconds";
}
function fail(): void {
  connection.value = { ...connection.value, value: "Failed", tone: "error" };
  log.push({ level: "error", source: "Transfer", message: "Could not send the file", detail: "flood_wait: FLOOD_WAIT_X 42" });
  alert.value = "Could not send the file";
}
</script>

<template>
  <button type="button" @click="connect">Connect</button>
  <button type="button" @click="retry">Retry</button>
  <button type="button" @click="fail">Error</button>
  <!-- Pinned to the bottom is the app's choice: wrap it in an element with position: sticky; bottom: 0. -->
  <UiStatusBar :items="items" :announcement="announcement" :alert="alert" label="App status">
    <template #end>
      <button type="button" :aria-expanded="logOpen" aria-controls="activity-log" @click="logOpen = !logOpen">
        Activity ({{ log.openErrors.length }} errors)
      </button>
    </template>
  </UiStatusBar>
  <div v-show="logOpen" id="activity-log">
    <UiActivityLog :entries="log.entries" clearable @dismiss="log.dismiss" @dismiss-all="log.dismissAll()" @clear="log.clear()" />
  </div>
</template>
