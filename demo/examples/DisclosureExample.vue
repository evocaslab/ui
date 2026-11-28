<script setup lang="ts">
import { useDisclosure } from "@evocaslab/ui";

const row = useDisclosure({ persistKey: "demo.disclosure.row" });
</script>

<template>
  <table>
    <tbody>
      <tr>
        <td>
          <!-- Any real button works as the trigger -->
          <button type="button" v-bind="row.triggerAttrs.value" @click="row.toggle()">
            {{ row.open.value ? "Hide" : "Show" }} details
          </button>
        </td>
        <td>Invoice 1042</td>
      </tr>
      <tr v-show="row.open.value" :id="row.regionId" :aria-labelledby="row.triggerId" role="group">
        <td colspan="2">Details of invoice 1042 (remembered across reloads).</td>
      </tr>
    </tbody>
  </table>
  <button type="button" @click="row.reveal()">reveal() from code</button>
</template>
