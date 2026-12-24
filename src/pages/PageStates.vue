<script setup lang="ts">
import "../lists/lists.css";
import "./pages.css";
import { computed } from "vue";

import { fmt } from "../lists/listText";
import UiListSkeleton from "../UiListSkeleton.vue";
import type { PageDetailStatus } from "./pageHeader";
import { usePageText } from "./pageText";

/**
 * Internal: what a page template shows instead of its content while `status` is not `ready`. Loading reuses the list
 * skeleton; each state has a slot of the same name to replace it. Not exported.
 */
const props = defineProps<{ status: PageDetailStatus; error?: string | undefined; name?: string | undefined }>();
const emit = defineEmits<{ retry: [] }>();
const text = usePageText();
const empty = computed(() => (props.name === undefined ? text.empty : fmt(text.emptyNamed, { name: props.name })));
const gone = computed(() => (props.name === undefined ? text.gone : fmt(text.goneNamed, { name: props.name })));
</script>

<template>
  <div v-if="status === 'loading'" class="ui-page__state" role="status" aria-busy="true">
    <slot name="loading">
      <span class="ui-list__sr">{{ text.loading }}</span>
      <UiListSkeleton />
    </slot>
  </div>
  <div v-else-if="status === 'error'" class="ui-page__state" role="alert">
    <slot name="error">
      <p>{{ error ?? text.error }}</p>
      <button type="button" class="ui-list__btn" @click="emit('retry')">{{ text.retry }}</button>
    </slot>
  </div>
  <div v-else-if="status === 'empty'" class="ui-page__state" role="status">
    <slot name="empty"><p>{{ empty }}</p></slot>
  </div>
  <div v-else-if="status === 'forbidden'" class="ui-page__state" role="alert">
    <slot name="forbidden">
      <p class="ui-page__state-title">{{ text.forbidden }}</p>
      <p>{{ text.forbiddenBody }}</p>
    </slot>
  </div>
  <div v-else-if="status === 'gone'" class="ui-page__state" role="status">
    <slot name="gone">
      <p class="ui-page__state-title">{{ gone }}</p>
      <p>{{ text.goneBody }}</p>
    </slot>
  </div>
</template>
