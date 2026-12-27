<script setup lang="ts">
import "../spacing.css";
import "../actions.css";
import { computed } from "vue";

import { useUiIcons } from "../icons";
import UiActionButton from "../UiActionButton.vue";
import { isPlainClick, type PageAction, type PageCrumb } from "./pageHeader";

/** Internal: the one main action of a page template, a link when it leads somewhere and a button when it does something. */
const props = defineProps<{ action: PageAction }>();
const emit = defineEmits<{ navigate: [crumb: PageCrumb]; action: [] }>();
const resolve = useUiIcons();
const path = computed(() => resolve(props.action.icon));

function onClick(event: MouseEvent): void {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  emit("navigate", props.action);
}
</script>

<template>
  <a v-if="action.to !== undefined" class="ui-action ui-action--primary ui-page__mainaction" :href="action.to" @click="onClick">
    <svg v-if="path !== ''" class="ui-action__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="path" /></svg>
    <span>{{ action.label }}</span>
  </a>
  <UiActionButton v-else class="ui-page__mainaction" variant="primary" :icon="action.icon" @click="emit('action')">{{ action.label }}</UiActionButton>
</template>
