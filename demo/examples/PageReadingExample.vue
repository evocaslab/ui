<script setup lang="ts">
import { ref } from "vue";

import { UiPageReading } from "@evocaslab/ui";

const said = ref("");
const sections = [
  { id: "brake-look", label: "Look at the pads" },
  { id: "brake-squeeze", label: "Squeeze the lever" },
  { id: "brake-roll", label: "Roll and stop" },
];
</script>

<template>
  <UiPageReading
    title="Check your brakes before a ride"
    subtitle="Three checks that take two minutes and need no tools."
    :crumbs="[{ label: 'Guides', to: '/guides' }, { label: 'Brakes' }]"
    status="ready"
    :sections="sections"
    :previous="{ label: 'Pump up a tyre', to: '/guides/tyre' }"
    :next="{ label: 'Change the brake pads', to: '/guides/pads' }"
    @navigate="said = `Opened ${$event.label}`"
  >
    <template #meta><span>2 minutes to read</span><span>Rim brakes</span></template>

    <p>Brakes wear slowly, so it is easy to miss the day they stop working well. Do these checks once a week, and always after the bike has stood in the rain.</p>

    <h2 id="brake-look">Look at the pads</h2>
    <p>Each pad has grooves cut across it. When the grooves are gone, the pad is worn out.</p>
    <ul>
      <li>The pad touches the rim, never the tyre.</li>
      <li>Both sides sit at the same distance from the rim.</li>
      <li>There is no metal showing.</li>
    </ul>

    <h2 id="brake-squeeze">Squeeze the lever</h2>
    <p>Pull it firmly. It should stop about halfway to the bar and spring back by itself.</p>
    <div class="ui-prose__note">
      <p><strong>The lever reaches the bar?</strong></p>
      <p>Do not ride. The cable is loose or the pads are worn out.</p>
    </div>

    <h2 id="brake-roll">Roll and stop</h2>
    <p>Walk beside the bike, pull one brake at a time and push forward. The braked wheel must hold.</p>
    <table>
      <thead><tr><th scope="col">What you notice</th><th scope="col">What to do</th></tr></thead>
      <tbody>
        <tr><td>A squeal</td><td>Clean the rim with a dry cloth</td></tr>
        <tr><td>The wheel still turns</td><td>Tighten the cable</td></tr>
      </tbody>
    </table>
  </UiPageReading>
  <p role="status">{{ said }}</p>
</template>
