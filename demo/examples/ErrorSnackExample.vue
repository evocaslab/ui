<script setup lang="ts">
import { ref } from "vue";

import { UiErrorSnack } from "@evocaslab/ui";

const error = ref("");
</script>

<template>
  <button type="button" class="ui-btn" data-demo-state="snack-error"@click="error = 'The order could not be saved: the server did not answer.'">Cause an error</button>
  <UiErrorSnack v-model="error" />
</template>
