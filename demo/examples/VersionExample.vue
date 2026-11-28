<script setup lang="ts">
import { ref } from "vue";

import { UiUpdatePrompt, UiVersionInfo, UiWhatsNew, parseChangelog, useUpdateCheck } from "@evocaslab/ui";

const CHANGELOG = `## [Unreleased]

## [1.3.0] - 2026-11-01

### Added

- Saved views on every list.

### Fixed

- The menu keeps its place after a reload.

## [1.2.0] - 2026-10-20

### Added

- A dark theme.
`;
const versions = parseChangelog(CHANGELOG);

const pageVersion = "1.2.0";
// The app asks its own server (for example GET /version); the library does no HTTP.
const serverVersion = ref("1.2.0");
const update = useUpdateCheck({ fetchVersion: () => Promise.resolve(serverVersion.value), current: pageVersion, intervalMs: 0 });
const log = ref("Nothing reloaded.");

function reload(): void {
  // The app decides: here `location.reload()` is only reported. Drafts live in the app's own useUnsavedGuard storage.
  log.value = "reload requested";
}
</script>

<template>
  <button type="button" @click="((serverVersion = '1.3.0'), update.check())">Deploy 1.3.0 on the server</button>
  <UiVersionInfo
    :page="{ version: pageVersion, build: 'a1b2c3' }"
    :server="{ version: serverVersion, build: serverVersion === pageVersion ? 'a1b2c3' : 'd4e5f6', date: '2026-11-01' }"
    :api="{ version: 'r42', date: '2026-10-28' }"
  />
  <UiUpdatePrompt :available="update.updateAvailable.value" :version="update.latest.value" :before-reload="() => void (log = 'draft saved')" @reload="reload" />
  <p>{{ log }}</p>
  <UiWhatsNew :versions="versions" current="1.3.0" last-seen="1.2.0" storage-key="demo" />
</template>
