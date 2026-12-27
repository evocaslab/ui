<script setup lang="ts">
import { ref } from "vue";

import { UiActionButton, UiPageBlock, UiPageDetail } from "@evocaslab/ui";

const done = ref(false);
const said = ref("");
const log = [
  { what: "Old pads removed, rim cleaned", who: "Marko", when: "09:40" },
  { what: "Olena agreed to a new cable", who: "Iryna", when: "09:15" },
  { what: "Bike checked in", who: "Iryna", when: "08:50" },
];
</script>

<template>
  <UiPageDetail
    title="Blue city bike"
    subtitle="The front brake rubs and the lever goes down to the bar."
    :crumbs="[{ label: 'Workshop', to: '/' }, { label: 'Repairs', to: '/repairs' }, { label: 'Blue city bike' }]"
    status="ready"
    name="repair"
    :action="done ? undefined : { label: 'Mark as ready', icon: 'success' }"
    @action="done = true"
    @navigate="said = `Opened ${$event.label}`"
  >
    <template #meta>
      <span class="ui-badge">{{ done ? "Ready for pickup" : "In progress" }}</span>
      <span>Repair 214</span>
      <span>Ready by 11:30 today</span>
    </template>
    <template #actions><UiActionButton icon="edit" @click="said = 'Edit'">Edit</UiActionButton></template>

    <UiPageBlock title="Work to do">
      <dl class="ui-page__facts">
        <div><dt>Replace the front brake pads</dt><dd>180 UAH</dd></div>
        <div><dt>Replace the brake cable</dt><dd>120 UAH</dd></div>
        <div><dt>Adjust and test ride</dt><dd>150 UAH</dd></div>
        <div><dt><strong>Total</strong></dt><dd><strong>450 UAH</strong></dd></div>
      </dl>
    </UiPageBlock>
    <UiPageBlock title="What happened">
      <ul class="ui-page__rows">
        <li v-for="entry in log" :key="entry.when" class="ui-page__row">
          <span class="ui-page__row-text">
            <span class="ui-page__row-title">{{ entry.what }}</span>
            <span class="ui-page__row-note">{{ entry.who }}</span>
          </span>
          <span class="ui-page__row-end">{{ entry.when }}</span>
        </li>
      </ul>
    </UiPageBlock>

    <template #aside>
      <UiPageBlock title="Owner">
        <dl class="ui-page__facts">
          <div><dt>Name</dt><dd>Olena</dd></div>
          <div><dt>Phone</dt><dd>+380 00 000 00 00</dd></div>
          <div><dt>Visits</dt><dd>3 since 2025</dd></div>
        </dl>
      </UiPageBlock>
    </template>
  </UiPageDetail>
  <p role="status">{{ said }}</p>
</template>
