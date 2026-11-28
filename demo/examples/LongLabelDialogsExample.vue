<script setup lang="ts">
import { provide, reactive, ref } from "vue";
import { UiConfirmDialog, UiDetailsDialog, UiFormDialog, uiDialogConfigKey, uiShellConfigKey, useUnsavedGuard } from "@evocaslab/ui";
import type { DetailSection } from "@evocaslab/ui";

// Ukrainian labels of about 35 characters on every action and title: the buttons wrap inside the dialog, and under
// 480 px they stack, so nothing runs past the edge (checked in a browser by e2e/dialog-fit.spec.ts).
provide(uiDialogConfigKey, {
  text: {
    close: "Закрити вікно перегляду подробиць",
    unsavedTitle: "Відкинути всі незбережені зміни у формі?",
    unsavedText: "Зміни у формі ще не збережено.",
    unsavedKeep: "Продовжити редагування цієї форми",
    unsavedDiscard: "Відкинути всі незбережені зміни",
  },
  storagePrefix: "demo.long-labels.",
});
provide(uiShellConfigKey, { text: { cancel: "Скасувати та закрити без збереження" } });

const confirming = ref(false);
const editing = ref(false);
const details = ref(false);
const form = reactive({ name: "Олена" });
const guard = useUnsavedGuard(editing, () => form);
const answer = ref("");

const sections: DetailSection[] = [
  { key: "main", title: "Налаштування сповіщень команди", rows: [
    { label: "Відповідальна особа за сповіщення", value: "Олена Коваленко" },
    { label: "Канал для термінових повідомлень", value: "Електронна пошта та SMS" },
  ] },
];
</script>

<template>
  <button type="button" @click="confirming = true">Confirm with long labels</button>
  <button type="button" @click="editing = true">Form with long labels</button>
  <button type="button" @click="details = true">Details with long labels</button>
  <p aria-live="polite">{{ answer }}</p>

  <UiConfirmDialog
    v-model="confirming"
    title="Підтвердьте дію ключем доступу або паролем"
    confirm-label="Підтвердити дію за допомогою пароля"
    cancel-label="Скасувати цю дію та повернутися"
    @confirm="answer = 'Підтверджено.'"
  >
    <template #alt><v-btn type="button" prepend-icon="mdi-key-variant">Підтвердити ключем доступу пристрою</v-btn></template>
  </UiConfirmDialog>

  <UiFormDialog
    v-model="editing"
    name="demo-long-labels"
    title="Редагувати налаштування сповіщень команди"
    submit-label="Зберегти всі зміни в налаштуваннях"
    :guard="guard"
    @submit="editing = false"
  >
    <v-text-field v-model="form.name" label="Ім'я відповідальної особи" />
  </UiFormDialog>

  <UiDetailsDialog v-model="details" title="Налаштування сповіщень команди продажу" :sections="sections">
    <template #actions><v-btn variant="text">Відкрити повну історію змін запису</v-btn></template>
  </UiDetailsDialog>
</template>
