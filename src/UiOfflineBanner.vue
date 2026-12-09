<script setup lang="ts">
import { computed } from "vue";

import "./shell/shell.css";
import { useShellText } from "./shell/shellText";
import { useOnline } from "./shell/useOnline";

/**
 * A banner that appears while the browser is offline (`useOnline`), as a polite `role=status` region that is always
 * in the page so the change is announced. Pass `online` to drive it yourself (for instance from failed requests).
 */
const props = withDefaults(defineProps<{ online?: boolean | undefined }>(), { online: undefined });
const detected = useOnline();
const offline = computed(() => !(props.online ?? detected.value));
const text = useShellText();
</script>

<template>
  <div class="ui-offline" role="status">
    <div v-if="offline" class="ui-offline__bar"><slot>{{ text.offlineBanner }}</slot></div>
  </div>
</template>
