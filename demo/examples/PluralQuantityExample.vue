<script setup lang="ts">
import { computed, ref } from "vue";
import { fromMilli, parseQuantity, quantityStep, uiPlural } from "@evocaslab/ui";

const days = ref(3);
const amount = ref("1,5");
const parsed = computed(() => parseQuantity(amount.value));
</script>

<template>
  <label>Days <input class="demo-input" v-model.number="days" type="number" min="0" /></label>
  <p>ru: {{ days }} {{ uiPlural(days, ["день", "дня", "дней"], "ru") }}; en: {{ days }} {{ uiPlural(days, ["day", "days"]) }}</p>
  <label>Amount <input class="demo-input" v-model="amount" inputmode="decimal" /></label>
  <p v-if="parsed.kind === 'ok'">{{ parsed.milli }} thousandths, shown as {{ fromMilli(parsed.milli, ",") }}</p>
  <p v-else>{{ parsed.kind === "empty" ? "By eye (empty)" : "Not a quantity" }}</p>
  <p>Step: {{ quantityStep("g") }} for g, {{ quantityStep("pcs") }} for pieces</p>
</template>
