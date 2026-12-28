<script setup lang="ts">
import { ref } from "vue";

import { UiTextRow } from "@evocaslab/ui";

const said = ref("");
</script>

<template>
  <!-- On a narrow screen the buttons move under the text. -->
  <UiTextRow>
    A helper was invited to the workshop and has not answered yet.
    <template #actions>
      <button type="button" class="ui-btn" @click="said = 'Invitation sent again'">Send again</button>
      <button type="button" class="ui-btn" @click="said = 'Invitation withdrawn'">Withdraw</button>
    </template>
  </UiTextRow>
  <p role="status">{{ said }}</p>
</template>
