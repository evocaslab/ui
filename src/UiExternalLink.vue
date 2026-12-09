<script setup lang="ts">
import "./shell/shell.css";
import { computed } from "vue";

import { safeHref } from "./safeHref";
import { useShellText } from "./shell/shellText";

/**
 * A link to another site: opens in a new tab with `rel="noopener noreferrer"`, shows a `↗` indicator after the text and
 * carries a visually hidden, translated "(opens in a new tab)" inside the link, so the accessible name has it. Use it for
 * every external link instead of a hand-written link with a new-tab target. The link text should name the destination.
 * An address with a scheme other than http, https, mailto or tel (`javascript:`) becomes `#`.
 */
const props = defineProps<{ href: string }>();
const text = useShellText();
const target = computed(() => safeHref(props.href));
</script>

<template>
  <a class="ui-external-link" :href="target" target="_blank" rel="noopener noreferrer"
    ><slot /><span class="ui-sr">{{ " " + text.opensInNewTab }}</span></a
  >
</template>
