<script setup lang="ts">
import "./shell/shell.css";
import { computed } from "vue";

import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";

/**
 * Tells the user that the server speaks an older API than this page was written for, so a missing feature is not a bug
 * of the page: ask for a server update. A newer server is fine and shows nothing. Pass the server's `apiRevision`
 * (`undefined` while unknown shows nothing) and the page's own. The region is always in the page (role=status), so the
 * text is announced when it appears; it has no timeout and no button. Texts come from `uiShellConfigKey`.
 */
const props = defineProps<{ serverRevision: number | undefined; pageRevision: number }>();
const text = useShellText();
const older = computed(() => props.serverRevision !== undefined && props.serverRevision < props.pageRevision);
</script>

<template>
  <div role="status">
    <p v-if="older" class="ui-update">{{ fmt(text.serverOlder, { server: serverRevision ?? 0, page: pageRevision }) }}</p>
  </div>
</template>
