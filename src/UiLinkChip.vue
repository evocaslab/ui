<script setup lang="ts">
import "./shell/shell.css";
import "./linkChip.css";
import { computed } from "vue";

import { brandIcons } from "./brandIcons";
import type { BrandIconName } from "./brandIcons";
import { safeHref } from "./safeHref";
import { useShellText } from "./shell/shellText";

/**
 * A link drawn as a chip: an icon, an optional name and the address as visible text, so a person (and a printed page)
 * sees where it goes. Like `UiExternalLink` it opens in a new tab with `rel="noopener noreferrer"`, says "(opens in a
 * new tab)" to a screen reader and turns an address with another scheme (`javascript:`) into `#`. The icon is a
 * `brand` from `brandIcons` or the `icon` slot, and is decorative: the name and address carry the meaning. The address
 * shows without its scheme and a trailing slash (`mailto:` and `tel:` links show the bare address) and breaks inside a
 * long word, so a chip never makes a phone-width page scroll sideways. At least 44 px tall.
 */
const props = defineProps<{
  href: string;
  /** A name shown before the address ("Source"); without it the chip shows the address only. */
  label?: string;
  brand?: BrandIconName;
}>();
const text = useShellText();
const target = computed(() => safeHref(props.href));
const address = computed(() => props.href.replace(/^(https?:\/\/|mailto:|tel:)/i, "").replace(/\/$/, ""));
const icon = computed(() => (props.brand ? brandIcons[props.brand] : undefined));
</script>

<template>
  <a class="ui-link-chip" :href="target" target="_blank" rel="noopener noreferrer">
    <span class="ui-link-chip__icon" aria-hidden="true">
      <slot name="icon">
        <svg v-if="icon" viewBox="0 0 24 24" width="20" height="20" fill="currentColor" focusable="false">
          <path :d="icon.path" />
        </svg>
      </slot>
    </span>
    <span class="ui-link-chip__text">
      <span v-if="label" class="ui-link-chip__label">{{ label }}</span>
      <span class="ui-link-chip__address">{{ address }}</span>
    </span>
    <span class="ui-sr">{{ " " + text.opensInNewTab }}</span>
  </a>
</template>
