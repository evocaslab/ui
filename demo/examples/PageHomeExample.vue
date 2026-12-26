<script setup lang="ts">
import { ref } from "vue";

import { UiPageBlock, UiPageDashboard, UiStatCard } from "@evocaslab/ui";
import type { PageStatus } from "@evocaslab/ui";

interface Job {
  id: string;
  bike: string;
  work: string;
  due: string;
}

const status = ref<PageStatus>("ready");
const said = ref("");
const today: Job[] = [
  { id: "214", bike: "Blue city bike", work: "Front brake and a new cable", due: "11:30" },
  { id: "215", bike: "Child trailer", work: "Left wheel is loose", due: "14:00" },
  { id: "217", bike: "Grey touring bike", work: "Yearly service", due: "17:30" },
];
const parts = [
  { name: "Brake pads, V-brake", left: "2 left" },
  { name: "Inner tube, 28 inch", left: "4 left" },
];
</script>

<template>
  <!-- One main action. While the page is empty it moves into the empty state. -->
  <UiPageDashboard
    title="Three repairs to finish today"
    subtitle="The first bike is picked up at 11:30. Two parts are running low."
    :hero="status === 'ready'"
    :status="status"
    name="repairs"
    :action="{ label: 'New repair', icon: 'add' }"
    @action="said = 'New repair'"
    @navigate="said = `Opened ${$event.label}`"
    @retry="status = 'ready'"
  >
    <template #highlight>
      <UiPageBlock title="Next pickup">
        <dl class="ui-page__facts">
          <div><dt>Bike</dt><dd>Blue city bike</dd></div>
          <div><dt>Owner</dt><dd>Olena</dd></div>
          <div><dt>Ready by</dt><dd>11:30</dd></div>
        </dl>
      </UiPageBlock>
    </template>

    <UiStatCard label="In the workshop" :value="9" note="3 due today" />
    <UiStatCard label="Waiting for parts" :value="2" note="Next delivery on Friday" />
    <UiStatCard label="Finished this week" :value="14" note="2 more than last week" />

    <UiPageBlock title="Due today" :span="2" :more="{ label: 'All repairs', to: '/repairs' }" @navigate="said = `Opened ${$event.label}`">
      <ul class="ui-page__rows">
        <li v-for="job in today" :key="job.id">
          <a class="ui-page__row" :href="`/repairs/${job.id}`" @click.prevent="said = `Opened ${job.bike}`">
            <span class="ui-page__row-text">
              <span class="ui-page__row-title">{{ job.bike }}</span>
              <span class="ui-page__row-note">{{ job.work }}</span>
            </span>
            <span class="ui-page__row-end">{{ job.due }}</span>
          </a>
        </li>
      </ul>
    </UiPageBlock>

    <UiPageBlock title="Order soon" description="Below the amount you want on the shelf.">
      <dl class="ui-page__facts">
        <div v-for="part in parts" :key="part.name"><dt>{{ part.name }}</dt><dd>{{ part.left }}</dd></div>
      </dl>
    </UiPageBlock>
  </UiPageDashboard>
  <p role="status">{{ said }}</p>
</template>
