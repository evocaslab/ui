<script setup lang="ts">
import { computed, ref, useId, type Component } from "vue";

import { UiBrand, UiExternalLink } from "@evocaslab/ui";

import { demoKits, FJORD_VALUES, scopedKitCss } from "../brandKits";
import { sourceUrl } from "../site";
import BlocksSample from "./brand/BlocksSample.vue";
import BrandListScreen from "./brand/BrandListScreen.vue";
import KitProvider from "./brand/KitProvider.vue";
import Step1AsIs from "./brand/Step1AsIs.vue";
import Step2Config from "./brand/Step2Config.vue";
import Step3Variable from "./brand/Step3Variable.vue";
import Step4Slot from "./brand/Step4Slot.vue";
import Step5Own from "./brand/Step5Own.vue";
import CodeBlock from "./CodeBlock.vue";
import SectionHeading from "./SectionHeading.vue";

const chosen = ref(demoKits[0].id);
const kit = computed(() => demoKits.find((one) => one.id === chosen.value) ?? demoKits[0]);
const css = computed(() => scopedKitCss(kit.value.tokens, ".brand-preview"));
const groupId = useId();

const importCode = `// vite.config.ts
import { brandPlugin } from "@evocaslab/ui/vite";
plugins: [vue(), brandPlugin()],

// main.ts
import brand from "virtual:ui-brand";
app.use(brand);`;
const vuetifyCode = `import { watch } from "vue";
import { useTheme } from "vuetify";
import { brandVuetifyThemes } from "@evocaslab/ui";
import tokens from "../brand/generated/tokens.json";

createVuetify({ theme: { themes: brandVuetifyThemes(tokens) } });

// In the root component: the kit's CSS and UiBrand follow data-theme, so keep it with Vuetify's theme.
const theme = useTheme();
watch(() => theme.global.current.value.dark, (dark) => (document.documentElement.dataset.theme = dark ? "dark" : "light"), { immediate: true });`;
const logoCode = `<UiBrand name="Fjord Teal" tagline="Operations">
  <template #logo>
    <img src="/brand/logo.svg" alt="" />
  </template>
</UiBrand>`;
const testCode = `import { brandContrastProblems } from "@evocaslab/ui/testing";

expect(brandContrastProblems(read("brand/generated/tokens.css"), read("node_modules/@evocaslab/ui/src/brand.css"))).toEqual([]);`;

// The steps' code is the source of the component that runs beside it, so the two cannot drift.
const sources = import.meta.glob<string>("./brand/Step*.vue", { eager: true, query: "?raw", import: "default" });
const source = (name: string): string => (sources[`./brand/${name}.vue`] ?? "").trimEnd();
const steps: { file: string; title: string; text: string; part: Component }[] = [
  { file: "Step1AsIs", title: "Use it as it is", text: "A block with its tone, icon, colours and keyboard behaviour. Most screens need nothing more.", part: Step1AsIs },
  { file: "Step2Config", title: "App-wide config", text: "Change something once for the whole app, such as the icon of a meaning or the texts.", part: Step2Config },
  { file: "Step3Variable", title: "A --ui-* variable or a brand kit", text: "Colours, fonts and radii are CSS variables: set one, or import a whole kit.", part: Step3Variable },
  { file: "Step4Slot", title: "A slot", text: "Put your own content where the block leaves room for it.", part: Step4Slot },
  { file: "Step5Own", title: "A composable with your own markup", text: "Keep the behaviour and draw it yourself. A new prop is only ever for behaviour.", part: Step5Own },
];
</script>

<template>
  <h1 class="text-headline-large mb-2">Use your brand</h1>
  <p class="intro mb-4">
    An app with a <UiExternalLink href="https://github.com/evocaslab/brandforge">Brandforge</UiExternalLink> kit imports the kit's tokens and one
    file of this library. The library's own blocks take the kit's colours, fonts, corners, density and focus colour,
    light and dark; an app drawn with Vuetify gives its theme the kit too (below).
  </p>

  <section class="mb-8" aria-labelledby="try">
    <SectionHeading id="try" label="One list screen, three kits">One list screen, three kits</SectionHeading>
    <p class="intro mb-3">
      The box holds the same list screen under each kit: the same markup, the same keys, no style of the app's own.
    </p>
    <fieldset class="kits">
      <legend>Kit of the box below (the theme switch in the header changes light and dark)</legend>
      <label v-for="one in demoKits" :key="one.id" class="kit">
        <input v-model="chosen" type="radio" :name="groupId" :value="one.id" :data-testid="`kit-${one.id}`" />
        {{ one.name }}
      </label>
    </fieldset>
    <component :is="'style'">{{ css }}</component>
    <div class="brand-preview" data-testid="brand-preview" :data-kit="kit.id">
      <KitProvider :key="kit.id" :kit="kit.kit">
        <UiBrand :name="kit.name" tagline="Orders" />
        <BrandListScreen />
        <BlocksSample />
      </KitProvider>
    </div>
  </section>

  <section class="mb-8" aria-labelledby="values">
    <SectionHeading id="values" label="What a kit sets">What a kit sets</SectionHeading>
    <p class="mb-2">
      Colours by role (light and dark), fonts and the focus colour come from Brandforge. Corners and density are five more
      values on <code>:root</code>, all optional; these are Fjord Teal's:
    </p>
    <CodeBlock :code="FJORD_VALUES.trimEnd()" label="corner and density values" />
    <p>
      A kit sets values only: never a rule on a <code>.ui-</code> class, a control under the target size or another
      keyboard behaviour. The full list is in
      <UiExternalLink :href="sourceUrl('docs/usage.md#what-a-kit-may-and-may-not-set')">what a kit may and may not set</UiExternalLink>.
    </p>
  </section>

  <section class="mb-8" aria-labelledby="import">
    <SectionHeading id="import" label="What to import">What to import</SectionHeading>
    <p class="mb-2">With Vite, one import brings the kit's colours, fonts and mark (for <code>UiBrand</code>):</p>
    <CodeBlock :code="importCode" label="import lines" />
    <p class="mb-2">A logo of your own goes in the <code>logo</code> slot instead:</p>
    <CodeBlock :code="logoCode" label="logo slot" />
    <p class="mb-2">
      The kit needs the roles <code>paper</code>, <code>ink</code> and <code>primary</code>; the others are used when
      present. Check its contrast in a test, which names every failing pair:
    </p>
    <CodeBlock :code="testCode" label="contrast test" />
    <p class="mb-2">
      Vuetify's own parts (dialogs, buttons, auth cards, fields, bars) read the Vuetify theme, not these variables. Give the
      theme the kit, as this site does:
    </p>
    <CodeBlock :code="vuetifyCode" label="Vuetify setup" />
    <p>
      An app whose colours live in the Vuetify theme, with no kit, imports <code>@evocaslab/ui/vuetify.css</code> instead.
    </p>
  </section>

  <section aria-labelledby="ladder">
    <SectionHeading id="ladder" label="Customize step by step">Customize step by step</SectionHeading>
    <p class="mb-4">Stop at the first step that does the job.</p>
    <ol class="ladder">
      <li v-for="(step, at) in steps" :key="step.file" class="step">
        <h3 class="text-title-medium">{{ at + 1 }}. {{ step.title }}</h3>
        <p class="mb-3">{{ step.text }}</p>
        <div class="live"><component :is="step.part" /></div>
        <CodeBlock :code="source(step.file)" :label="`step ${String(at + 1)} code`" />
      </li>
    </ol>
  </section>
</template>

<style scoped>
.intro {
  max-width: 65ch;
}
.kits {
  display: flex;
  flex-wrap: wrap;
  gap: 0 1.5rem;
  margin-block: 0 0.75rem;
  border: 0;
  padding: 0;
}
.kit {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 44px;
  cursor: pointer;
}
.kit input {
  width: 1.25rem;
  height: 1.25rem;
}
.brand-preview {
  display: grid;
  gap: 1rem;
  max-width: 48rem;
  padding: 1.25rem;
  border: 1px solid var(--ui-card-border, currentColor);
  border-radius: 12px;
  background: var(--ui-paper);
  color: var(--ui-ink);
  font-family: var(--ui-font-body);
}
.ladder {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
  gap: 1rem;
  padding: 0;
  list-style: none;
}
.step {
  min-width: 0;
  padding: 1rem;
  border: 1px solid var(--ui-card-border, currentColor);
  border-radius: 12px;
}
.step h3 {
  margin: 0 0 0.5rem;
}
.live {
  margin-bottom: 0.75rem;
}
</style>
