<script setup lang="ts">
import "./shell/shell.css";
import { useShellText } from "./shell/shellText";

/**
 * A link to another site: opens in a new tab with `rel="noopener noreferrer"`, shows a `↗` indicator after the text and
 * carries a visually hidden, translated "(opens in a new tab)" inside the link, so the accessible name has it. Use it for
 * every external link instead of a hand-written `<a target="_blank">`. The link text should name the destination.
 */
defineProps<{ href: string }>();
const text = useShellText();
</script>

<template>
  <a class="ui-external-link" :href="href" target="_blank" rel="noopener noreferrer"
    ><slot /><span class="ui-sr">{{ " " + text.opensInNewTab }}</span></a
  >
</template>
