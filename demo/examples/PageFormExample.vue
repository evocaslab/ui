<script setup lang="ts">
import { ref } from "vue";

import { UiPageBlock, UiPageForm, UiSelectField, UiTextField } from "@evocaslab/ui";

const empty = { bike: "", problem: "", owner: "", phone: "", day: "today" };
const repair = ref({ ...empty });
const said = ref("");
const days = [
  { value: "today", title: "Today" },
  { value: "tomorrow", title: "Tomorrow" },
  { value: "week", title: "This week" },
];
const needed = (message: string) => (value: string) => value.trim() !== "" || message;
</script>

<template>
  <!-- Save is the one main action, in the bar that stays in view. Press it with the form empty: every message shows and the
       focus goes to the first wrong field. `required` marks the label, the rule gives the message. -->
  <UiPageForm
    title="New repair"
    subtitle="Write down the bike and the problem. You can add prices later."
    status="ready"
    save-label="Save repair"
    :model="repair"
    @submit="said = `Saved ${repair.bike}`"
    @cancel="repair = { ...empty }"
  >
    <UiPageBlock title="The bike">
      <UiTextField v-model="repair.bike" label="Bike" name="bike" hint="Colour and type, so anyone can find it on the rack" required :rules="[needed('Name the bike')]" />
      <UiTextField v-model="repair.problem" label="What is wrong" name="problem" multiline required :rules="[needed('Describe the problem')]" />
      <UiSelectField v-model="repair.day" label="Ready by" name="day" :options="days" />
    </UiPageBlock>
    <UiPageBlock title="The owner" description="We call when the bike is ready.">
      <div class="ui-page__pair">
        <UiTextField v-model="repair.owner" label="Name" name="owner" autocomplete="off" />
        <UiTextField v-model="repair.phone" label="Phone" name="phone" kind="tel" autocomplete="off" />
      </div>
    </UiPageBlock>
  </UiPageForm>
  <p role="status">{{ said }}</p>
</template>
