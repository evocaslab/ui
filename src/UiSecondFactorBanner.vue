<script setup lang="ts">
import { computed } from "vue";

import UiBanner from "./UiBanner.vue";
import { formatCredentialDate } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";

/**
 * The notice of a required second factor. With `deadline` (the day the grace period ends) it is a warning that names
 * the day and has a button that emits `enrol` (the app opens its account page). With `mustEnrol` (the grace period is
 * over and the session is limited) it is an error saying only the account page opens until a second factor is added;
 * it wins over a deadline. Nothing when neither applies. Texts come from `uiShellConfigKey` (`factor*`).
 */
const props = withDefaults(
  defineProps<{
    deadline?: Date | string | null | undefined;
    mustEnrol?: boolean;
    locale?: string | undefined;
  }>(),
  { deadline: null, mustEnrol: false, locale: undefined },
);
const emit = defineEmits<{ enrol: [] }>();
const text = useShellText();

const day = computed(() => (props.deadline === null || props.deadline === undefined ? "" : formatCredentialDate(props.deadline, props.locale)));
</script>

<template>
  <UiBanner v-if="mustEnrol" tone="error" :title="text.factorNowTitle" data-testid="factor-banner-now">{{ text.factorNowText }}</UiBanner>
  <UiBanner v-else-if="day !== ''" tone="warning" :title="text.factorSoonTitle" data-testid="factor-banner-soon">
    {{ text.factorSoonText.replace("{n}", day) }}
    <template #action>
      <button type="button" class="ui-btn" data-testid="factor-banner-enrol" @click="emit('enrol')">{{ text.factorEnrol }}</button>
    </template>
  </UiBanner>
</template>
