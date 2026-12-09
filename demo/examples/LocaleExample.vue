<script setup lang="ts">
import { ref } from "vue";
import { pickLocale, UiLanguageSwitch, useLocale } from "@evocaslab/ui";

const locales = [
  { code: "en", label: "English", flag: "GB" },
  { code: "uk", label: "Українська", short: "Укр", flag: "UA" },
  { code: "de", label: "Deutsch", flag: "DE" },
];
// Demo-only: a detached element, so the demo page keeps its own lang. An app omits `root` (it defaults to <html>).
const stage = document.createElement("div");
const { locale, setLocale } = useLocale({
  locales: locales.map((option) => option.code),
  storageKey: "demo.locale",
  fallback: "en",
  root: stage,
});
const guess = pickLocale({ locales: ["en", "uk"], stored: undefined, browserLanguages: ["uk-UA", "en-US"], fallback: "en" });

// Five and twenty options: `variant="auto"` gives a menu, and a filter field from 12 options.
const five = [...locales, { code: "fr", label: "Français", flag: "FR" }, { code: "ar", label: "العربية" }];
const codes = ["pl", "nl", "it", "es", "ro", "bg", "lt", "hu", "pt", "cs", "sk", "sl", "hr", "sv", "et"];
const twenty = [...five, ...codes.map((code) => ({ code, label: `Language ${code}` }))];
const picked = ref("en");
const flags = ref(false);
</script>

<template>
  <p>Compact menu (the default): <UiLanguageSwitch :model-value="locale" :locales="locales" @update:model-value="setLocale" /></p>
  <p>Segmented: <UiLanguageSwitch variant="segmented" :model-value="locale" :locales="locales" @update:model-value="setLocale" /></p>
  <p>Segmented, caption only for screen readers: <UiLanguageSwitch variant="segmented" compact :model-value="locale" :locales="locales" @update:model-value="setLocale" /></p>
  <p>Chosen: {{ locale }} (the page's lang attribute follows it). A browser asking for uk-UA gets: {{ guess }}.</p>
  <p><label><input v-model="flags" type="checkbox" /> Flags (off by default; the app opts in and gives a region per language)</label></p>
  <p>Auto, 3 languages (segmented): <UiLanguageSwitch v-model="picked" variant="auto" :locales="locales" :flags="flags" /></p>
  <p>Auto, 5 languages (menu): <UiLanguageSwitch v-model="picked" variant="auto" :locales="five.slice(0, 5)" :flags="flags" /></p>
  <p>Auto, 20 languages (menu with a filter field): <UiLanguageSwitch v-model="picked" variant="auto" :locales="twenty" :flags="flags" /></p>
</template>
