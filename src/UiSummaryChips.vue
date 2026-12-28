<script setup lang="ts">
import "./shell/shell.css";
import type { SummaryChip } from "./shell/summaryChip";

/**
 * A row of counts that also filter: "Failed 3", "Waiting 7". Each chip is a real toggle button (`aria-pressed`, at least
 * 44 px) and says its count in text; the active one is also marked with a check, not only a colour. `modelValue` is the
 * active key (`undefined` for none); pressing the active chip clears it. For several filters at once pass
 * `v-model:selected` (a list of keys) instead: each chip then toggles on its own.
 */
const props = defineProps<{ items: readonly SummaryChip[]; label?: string; selected?: readonly string[] | undefined }>();
const emit = defineEmits<{ "update:selected": [keys: string[]] }>();
const model = defineModel<string | undefined>();
const pressed = (key: string) => (props.selected === undefined ? model.value === key : props.selected.includes(key));
const toggle = (key: string) => {
  if (props.selected === undefined) model.value = model.value === key ? undefined : key;
  else emit("update:selected", pressed(key) ? props.selected.filter((k) => k !== key) : [...props.selected, key]);
};
</script>

<template>
  <div class="ui-chips" role="group" :aria-label="label">
    <button v-for="item in items" :key="item.key" type="button" class="ui-chips__chip" :aria-pressed="pressed(item.key)" @click="toggle(item.key)">
      <span v-if="pressed(item.key)" aria-hidden="true">{{ "✓ " }}</span>{{ item.label }}<span v-if="item.count !== undefined" class="ui-chips__count">{{ ` ${item.count}` }}</span>
    </button>
  </div>
</template>
