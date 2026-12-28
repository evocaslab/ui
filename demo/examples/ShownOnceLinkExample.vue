<script setup lang="ts">
import { UiShownOnceLink } from "@evocaslab/ui";
</script>

<template>
  <UiShownOnceLink
    value="https://app.example.com/invite/9f2c"
    label="Invitation link"
    note="Shown only now. Anyone who has it can join, once, until 3 January."
  />
  <UiShownOnceLink
    value="https://app.example.com/reset/41ab"
    label="Посилання для зміни пароля"
    note="Показується лише зараз. Хто має це посилання, може один раз змінити пароль для olena@example.com."
    copy-text="Копіювати"
  />
</template>
