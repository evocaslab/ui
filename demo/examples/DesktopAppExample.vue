<script setup lang="ts">
import { ref } from "vue";

import { BackendError, createBackendCall, createTranslator, useFileDrop, usePersistedRef } from "@evocaslab/ui";

// Texts: `t()` takes only the keys of `en`; `uk` may lack one (it falls back), and a parity test catches that.
const en = { title: "Import", dropHint: "Drop .csv files anywhere on this page", picked: "{count} file(s) taken", count: "Calls made: {n}" };
const uk = { title: "Імпорт", dropHint: "Перетягніть файли .csv будь-куди на сторінку", picked: "Узято файлів: {count}", count: "Викликів: {n}" };
const lang = usePersistedRef<"en" | "uk">("lang", "en", { prefix: "demo.app.", validate: (value): value is "en" | "uk" => value === "en" || value === "uk" });
const t = createTranslator({ defaults: en, locales: { uk }, locale: lang });

// The backend: Tauri's invoke inside the desktop shell, an HTTP POST here (a stand-in fetch keeps the demo offline).
const call = createBackendCall<{ import_files: { args: { names: string[] }; result: { count: number } } }>({
  fetch: async (_url, init) => Promise.resolve(new Response(JSON.stringify({ count: (JSON.parse(String(init?.body)) as { names: string[] }).names.length }))),
});
const calls = usePersistedRef("calls", 0, { prefix: "demo.app." });
const status = ref("");

const { dragging, take } = useFileDrop({
  accept: ".csv",
  onDrop: (drop) => {
    const names = [...drop.files.map((file) => file.name), ...drop.paths];
    void call("import_files", { names })
      .then((result) => {
        calls.value += 1;
        status.value = t("picked", { count: result.count });
      })
      .catch((error: unknown) => {
        status.value = error instanceof BackendError ? `${error.kind}: ${error.message}` : String(error);
      });
  },
});

function onPick(event: Event): void {
  const input = event.target;
  if (input instanceof HTMLInputElement) take(input.files);
}
</script>

<template>
  <section :aria-label="t('title')">
    <p v-if="dragging"><strong>Drop to import</strong></p>
    <p>
      <label>
        Language
        <select v-model="lang">
          <option value="en">English</option>
          <option value="uk">Українська</option>
        </select>
      </label>
    </p>
    <p>{{ t("dropHint") }}</p>
    <p>
      <label>
        {{ t("title") }}
        <input type="file" accept=".csv" multiple style="max-width: 100%" @change="onPick">
      </label>
    </p>
    <p role="status">{{ status }}</p>
    <p>{{ t("count", { n: calls }) }}</p>
  </section>
</template>
