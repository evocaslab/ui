<script setup lang="ts">
import "./shell/shell.css";
import { ref, watch } from "vue";

/**
 * Tells the user that this tab shows data older than the server's, with a Refresh button. It never fetches: the app
 * decides `stale` (a version header, a push message) and reloads on `refresh`. A polite `role="status"` region stays in
 * the page while the notice is hidden, so it is announced when it appears. Dismiss hides it for the current stale
 * cycle; it returns when `stale` goes false and true again. `message`, `refreshLabel` and `dismissLabel` replace the
 * English texts. It animates nothing and paints no tint, so reduced motion and forced colours need no extra rule.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{
    stale: boolean;
    message?: string;
    refreshLabel?: string;
    dismissLabel?: string;
  }>(),
  {
    message: "This tab is out of date. Refresh to see the latest data.",
    refreshLabel: "Refresh",
    dismissLabel: "Dismiss",
  },
);
const emit = defineEmits<{ refresh: []; dismiss: [] }>();

const dismissed = ref(false);
watch(
  () => props.stale,
  (stale) => {
    if (!stale) dismissed.value = false;
  },
);

function dismiss(): void {
  dismissed.value = true;
  emit("dismiss");
}
</script>

<template>
  <div class="ui-banner-region" role="status">
    <div v-if="stale && !dismissed" v-bind="$attrs" class="ui-banner ui-banner--warning ui-stale-tab">
      <div class="ui-banner__body">
        <span class="ui-banner__text">{{ message }}</span>
      </div>
      <div class="ui-banner__actions">
        <button type="button" class="ui-btn" @click="emit('refresh')">{{ refreshLabel }}</button>
        <button type="button" class="ui-btn" @click="dismiss">{{ dismissLabel }}</button>
      </div>
    </div>
  </div>
</template>
