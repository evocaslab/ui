<script setup lang="ts">
import { computed, ref } from "vue";

import { UiActionButton, UiBanner, UiBrand, UiCheckboxField, UiTextField } from "@evocaslab/ui";
import CodeBlock from "./CodeBlock.vue";

interface BrandKit {
  id: string;
  name: string;
  tagline: string;
  mark: string;
  light: Record<string, string>;
  dark: Record<string, string>;
}

const DEFAULT_KIT: BrandKit = {
  id: "amber",
  name: "Amber Studio",
  tagline: "Default @evocaslab/ui Brandforge kit",
  mark: "M12 2L2 19h20L12 2zm0 4.5L18.2 17H5.8L12 6.5z",
  light: {
    "--ui-paper": "#F6F7FB",
    "--ui-surface": "#FFFFFF",
    "--ui-surface-sunken": "#E4E7F2",
    "--ui-ink": "#14151F",
    "--ui-muted": "#545868",
    "--ui-border-strong": "#7B7F92",
    "--ui-primary": "#A85F00",
    "--ui-on-primary": "#FEFEFE",
    "--ui-primary-text": "#8A4D00",
    "--ui-focus": "#14151E",
    "--ui-field-bg": "#FFFFFF",
    "--ui-field-fg": "#14151F",
    "--ui-field-border": "#7B7F92",
    "--ui-field-focus": "#A85F00",
    "--ui-banner-info": "#1D4ED8",
    "--ui-banner-success": "#166534",
    "--ui-banner-warning": "#9A3412",
    "--ui-banner-error": "#B91C1C",
  },
  dark: {
    "--ui-paper": "#111219",
    "--ui-surface": "#1A1C26",
    "--ui-surface-sunken": "#262938",
    "--ui-ink": "#ECEEF8",
    "--ui-muted": "#A9AEC4",
    "--ui-border-strong": "#878CA3",
    "--ui-primary": "#FFB43A",
    "--ui-on-primary": "#2B1A00",
    "--ui-primary-text": "#FFD28A",
    "--ui-focus": "#EDEFF8",
    "--ui-field-bg": "#1A1C26",
    "--ui-field-fg": "#ECEEF8",
    "--ui-field-border": "#878CA3",
    "--ui-field-focus": "#FFB43A",
    "--ui-banner-info": "#93C5FD",
    "--ui-banner-success": "#86EFAC",
    "--ui-banner-warning": "#FDBA74",
    "--ui-banner-error": "#FCA5A5",
  },
};

const kits: readonly BrandKit[] = [
  DEFAULT_KIT,
  {
    id: "fjord",
    name: "Fjord Teal",
    tagline: "Alternate Brandforge kit",
    mark: "M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 4a6 6 0 1 1-6 6 6 6 0 0 1 6-6z",
    light: {
      "--ui-paper": "#F3F7F8",
      "--ui-surface": "#FFFFFF",
      "--ui-surface-sunken": "#DCE7EA",
      "--ui-ink": "#102026",
      "--ui-muted": "#455C66",
      "--ui-border-strong": "#5E7984",
      "--ui-primary": "#0B6E75",
      "--ui-on-primary": "#FFFFFF",
      "--ui-primary-text": "#08575D",
      "--ui-focus": "#0B242B",
      "--ui-field-bg": "#FFFFFF",
      "--ui-field-fg": "#102026",
      "--ui-field-border": "#5E7984",
      "--ui-field-focus": "#0B6E75",
      "--ui-banner-info": "#0E7490",
      "--ui-banner-success": "#166534",
      "--ui-banner-warning": "#9A3412",
      "--ui-banner-error": "#B91C1C",
    },
    dark: {
      "--ui-paper": "#0D1518",
      "--ui-surface": "#152227",
      "--ui-surface-sunken": "#1F3239",
      "--ui-ink": "#E6F1F4",
      "--ui-muted": "#A3BAC2",
      "--ui-border-strong": "#73919C",
      "--ui-primary": "#5DD6DF",
      "--ui-on-primary": "#05272A",
      "--ui-primary-text": "#8FE5EB",
      "--ui-focus": "#E6F1F4",
      "--ui-field-bg": "#152227",
      "--ui-field-fg": "#E6F1F4",
      "--ui-field-border": "#73919C",
      "--ui-field-focus": "#5DD6DF",
      "--ui-banner-info": "#67E8F9",
      "--ui-banner-success": "#86EFAC",
      "--ui-banner-warning": "#FDBA74",
      "--ui-banner-error": "#FCA5A5",
    },
  },
];

const activeKitId = ref<string>(DEFAULT_KIT.id);
const previewMode = ref<"light" | "dark">("light");
const sampleName = ref("Quarterly report");
const sampleEnabled = ref(true);

const activeKit = computed(() => kits.find((kit) => kit.id === activeKitId.value) ?? DEFAULT_KIT);
const previewStyle = computed(() => (previewMode.value === "dark" ? activeKit.value.dark : activeKit.value.light));

const brandforgeSnippet = `// main.ts
import "./brand/generated/tokens.css";
import "@evocaslab/ui/brand.css";
import "@evocaslab/ui/focus.css";`;

const vuetifySnippet = `// main.ts (after Vuetify styles)
import "vuetify/styles";
import "@evocaslab/ui/vuetify.css";
import "@evocaslab/ui/focus.css";`;

const logoSnippet = `<UiBrand name="Fjord Teal" tagline="Operations">
  <template #logo>
    <img src="/brand/logo.svg" alt="" />
  </template>
</UiBrand>`;
</script>

<template>
  <h1 class="text-headline-large mb-2">Use your brand</h1>
  <p class="mb-4">
    Every component reads semantic <code>--ui-*</code> variables and draws built-in SVG icons without an icon font.
    Pick the lightest layer of the customizing ladder that solves your task.
  </p>

  <h2 id="live-switch" class="text-title-large mb-2">Try two Brandforge kits</h2>
  <p class="mb-3">
    Switch between two distinct Brandforge palettes and both colour schemes. All pairs meet WCAG AA contrast
    (4.5:1 for text, 3:1 for controls).
  </p>

  <div class="kit-controls mb-3" role="group" aria-label="Brand kit preview controls">
    <div class="kit-buttons">
      <button
        v-for="kit in kits"
        :key="kit.id"
        type="button"
        class="kit-btn"
        :aria-pressed="activeKitId === kit.id"
        :data-testid="`kit-${kit.id}`"
        @click="activeKitId = kit.id"
      >
        {{ kit.name }}
      </button>
    </div>
    <div class="kit-buttons">
      <button
        type="button"
        class="kit-btn"
        :aria-pressed="previewMode === 'light'"
        data-testid="preview-light"
        @click="previewMode = 'light'"
      >
        Light
      </button>
      <button
        type="button"
        class="kit-btn"
        :aria-pressed="previewMode === 'dark'"
        data-testid="preview-dark"
        @click="previewMode = 'dark'"
      >
        Dark
      </button>
    </div>
  </div>

  <section
    class="kit-preview mb-6"
    :data-theme="previewMode"
    :data-kit="activeKit.id"
    :style="previewStyle"
    aria-label="Live brand kit preview"
  >
    <div class="kit-preview__card">
      <UiBrand :name="activeKit.name" :tagline="activeKit.tagline" stacked>
        <template #logo>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" class="kit-logo">
            <path :d="activeKit.mark" />
          </svg>
        </template>
      </UiBrand>

      <UiBanner tone="success" title="Kit active">
        Colours and contrast roles come from the selected brand kit.
      </UiBanner>

      <UiTextField
        v-model="sampleName"
        label="Workspace name"
        hint="Shown in the app shell header."
      />

      <UiCheckboxField
        v-model="sampleEnabled"
        variant="switch"
        label="Enable automatic backups"
      />

      <div class="kit-preview__actions">
        <UiActionButton variant="primary">Save changes</UiActionButton>
        <UiActionButton>Cancel</UiActionButton>
      </div>
    </div>
  </section>

  <h2 id="ladder" class="text-title-large mb-2">The customizing ladder</h2>
  <ol class="ladder ml-6 mb-6">
    <li><strong>As is:</strong> drop a component in with sensible defaults and built-in SVG icons.</li>
    <li>
      <strong>App-wide config:</strong> provide translations or icon overrides once with
      <code>uiDialogConfigKey</code>, <code>uiShellConfigKey</code>, <code>uiListConfigKey</code>,
      <code>uiPageConfigKey</code> or <code>uiThemeConfigKey</code>.
    </li>
    <li>
      <strong>Brand kit or CSS variables:</strong> import <code>@evocaslab/ui/brand.css</code> after your Brandforge
      kit, <code>@evocaslab/ui/vuetify.css</code> after Vuetify, or override individual <code>--ui-*</code> tokens.
    </li>
    <li><strong>Slots:</strong> replace an icon, action, toolbar, empty state or header region without copying the component.</li>
    <li>
      <strong>Composables with your own markup:</strong> use <code>useList</code>, <code>useFieldRules</code>,
      <code>useDisclosure</code> or <code>useTheme</code> directly when you need a completely custom shell.
    </li>
  </ol>

  <h2 id="brandforge" class="text-title-large mb-2">Brandforge kit (one import)</h2>
  <p class="mb-2">
    Import your generated <code>tokens.css</code> first, then <code>@evocaslab/ui/brand.css</code>. Colours, fonts,
    light and dark schemes all follow automatically:
  </p>
  <CodeBlock :code="brandforgeSnippet" label="Brandforge bridge import" class="mb-4" />

  <h2 id="vuetify" class="text-title-large mb-2">Vuetify colour bridge</h2>
  <p class="mb-2">
    If your app uses Vuetify as its colour source, import the shared bridge instead of mapping
    <code>--ui-field-*</code> variables by hand:
  </p>
  <CodeBlock :code="vuetifySnippet" label="Vuetify bridge import" class="mb-4" />

  <h2 id="logo" class="text-title-large mb-2">Add your logo</h2>
  <p class="mb-2">Pass your brand SVG or image into the <code>logo</code> slot of <code>UiBrand</code>:</p>
  <CodeBlock :code="logoSnippet" label="UiBrand logo example" class="mb-4" />
</template>

<style scoped>
.kit-controls {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.5rem 1rem;
}
.kit-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.kit-btn {
  min-height: 44px;
  padding: 0 1rem;
  border: 1px solid var(--ui-border-strong, currentColor);
  border-radius: var(--ui-control-radius, 0.5rem);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
/* The controls sit outside the preview, where no kit sets --ui-*: the demo theme's text and surface colours, swapped,
   keep the contrast in both themes (its primary with white text is 3:1 in dark). */
.kit-btn[aria-pressed="true"] {
  border-color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
  font-weight: 600;
}
@media (forced-colors: active) {
  .kit-btn[aria-pressed="true"] {
    background: SelectedItem;
    color: SelectedItemText;
  }
}
.kit-btn:focus-visible {
  outline: var(--focus-ring, 2px solid currentColor);
  outline-offset: var(--focus-offset, 2px);
}
.kit-preview {
  padding: 1rem;
  border: 1px solid var(--ui-border-strong, currentColor);
  border-radius: var(--ui-card-radius, 8px);
  background: var(--ui-paper, Canvas);
  color: var(--ui-ink, CanvasText);
}
.kit-preview__card {
  display: grid;
  gap: 1rem;
  max-width: 34rem;
  padding: 1rem;
  border: 1px solid var(--ui-border-strong, currentColor);
  border-radius: var(--ui-card-radius, 8px);
  background: var(--ui-surface, Canvas);
}
.kit-logo {
  width: 2rem;
  height: 2rem;
  fill: var(--ui-primary, currentColor);
}
.kit-preview__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.ladder li {
  margin-bottom: 0.5rem;
  overflow-wrap: anywhere;
}
</style>
