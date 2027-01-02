<script setup lang="ts">
import { computed, ref, watch } from "vue";

import "./dialogActions.css";
import "./shell/shell.css";
import { useDialogConfig } from "./dialogs/dialogText";
import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import UiFileInput from "./UiFileInput.vue";
import type { ImportCheck } from "./dialogs/importCheck";
import { useUiIcons, vuetifyIcon } from "./icons";
import { fmt } from "./lists/listText";
import { logTechnical, userCause } from "./lists/userError";
import { uiPlural } from "./locale/plural";
import { useShellText } from "./shell/shellText";

/**
 * Imports one file in two steps: a picked file is first checked without writing anything, the problems are listed by
 * row, and only a clean file can be imported. The app supplies both steps: `check(file)` returns `{ rows, errors }`
 * (`ImportCheck`; no errors means clean) and `importer(file)` does the write; a callback that throws a `UserFacingError` shows its text, any other error the kit's own
 * in an alert. The `help` slot carries the format help (columns, an example, limits) above the file field. The check
 * runs by itself when a file is picked; picking another file checks it again. The result is announced politely
 * (`role="status"`), the problems are a list named "Row N: message", the first `maxErrors` (default 50) of them, then
 * "and N more". Esc and Cancel close unless a check or the import is running; a successful import closes the dialog and
 * emits `imported`. `name` keys the remembered full-screen choice, so it is unique per dialog; `accept` is a hint for
 * the picker, never security: the app's check and the server read the bytes. Texts: shell texts `import*` and `cancel`.
 */
const props = withDefaults(
  defineProps<{
    name: string;
    title: string;
    check: (file: File) => Promise<ImportCheck>;
    importer: (file: File) => Promise<void>;
    accept?: string;
    maxErrors?: number;
  }>(),
  { accept: "", maxErrors: 50 },
);
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ imported: [file: File] }>();
defineSlots<{ help?: () => unknown }>();

const text = useShellText();
const { icons } = useDialogConfig();
const resolve = useUiIcons();
const draw = (icon: string) => vuetifyIcon(resolve(icon));
const file = ref<File | null>(null);
const result = ref<ImportCheck | null>(null);
const checking = ref(false);
const importing = ref(false);
const failure = ref("");
let token = 0;

function reset(): void {
  token += 1;
  file.value = null;
  result.value = null;
  checking.value = false;
  importing.value = false;
  failure.value = "";
}
watch(open, (isOpen) => {
  if (isOpen) reset();
});

/** The app's own words (a `UserFacingError`), else the general ones; a technical error goes to the console. */
function messageOf(error: unknown, fallback: string): string {
  logTechnical(error, "UiImportDialog");
  return userCause(error) || fallback;
}

async function pick(files: File[]): Promise<void> {
  const picked = files[0];
  if (picked === undefined || importing.value) return;
  reset();
  file.value = picked;
  const mine = token;
  checking.value = true;
  try {
    const checked = await props.check(picked);
    if (mine === token) result.value = checked;
  } catch (error) {
    if (mine === token) failure.value = messageOf(error, text.importCheckFailed);
  } finally {
    if (mine === token) checking.value = false;
  }
}

async function run(): Promise<void> {
  const picked = file.value;
  if (picked === null || result.value === null || result.value.errors.length > 0 || importing.value) return;
  importing.value = true;
  failure.value = "";
  try {
    await props.importer(picked);
    open.value = false;
    emit("imported", picked);
  } catch (error) {
    failure.value = messageOf(error, text.importCheckFailed);
  } finally {
    importing.value = false;
  }
}

const busy = computed(() => checking.value || importing.value);
const clean = computed(() => result.value !== null && result.value.errors.length === 0);
const shown = computed(() => (result.value?.errors ?? []).slice(0, props.maxErrors));
const hidden = computed(() => (result.value?.errors.length ?? 0) - shown.value.length);
const summary = computed(() => {
  if (checking.value) return text.importChecking;
  if (result.value === null) return "";
  if (clean.value) return fmt(text.importClean, { n: result.value.rows });
  const forms = text.importProblems.split("|").map((form) => form.trim());
  const lang = typeof document === "undefined" ? "en" : document.documentElement.lang || "en";
  return fmt(uiPlural(result.value.errors.length, forms, lang), { n: result.value.errors.length });
});
</script>

<template>
  <MovableDialog v-model="open" :name="name" max-width="640" :persistent="busy">
    <v-card data-testid="import-dialog">
      <DialogTitle :on-close="() => { if (!busy) open = false; }" :icon="icons.upload">{{ title }}</DialogTitle>
      <v-card-text>
        <div v-if="$slots['help']" class="mb-3" data-testid="import-help"><slot name="help" /></div>
        <UiFileInput :label="text.importFile" compact :accept="accept" :disabled="busy" @add="pick" />
        <p v-if="file" class="mt-2" data-testid="import-file">{{ file.name }}</p>
        <div role="status" class="mt-3" data-testid="import-status">{{ summary }}</div>
        <template v-if="result !== null && result.errors.length > 0">
          <ul class="ui-import__errors mt-2" data-testid="import-errors">
            <li v-for="(error, index) in shown" :key="index">
              <strong>{{ fmt(text.importRow, { n: error.row }) }}:</strong> {{ error.message }}
            </li>
            <li v-if="hidden > 0">{{ fmt(text.importMore, { n: hidden }) }}</li>
          </ul>
        </template>
        <v-alert v-if="failure" type="error" :icon="draw('error')" variant="tonal" density="compact" class="mt-3" role="alert" data-testid="import-failure">{{ failure }}</v-alert>
      </v-card-text>
      <v-card-actions class="ui-dialog-actions ui-dialog-actions--compact">
        <v-spacer />
        <v-btn :disabled="busy" data-testid="import-cancel" @click="open = false">{{ text.cancel }}</v-btn>
        <v-btn color="primary" variant="flat" :prepend-icon="draw(icons.upload)" :disabled="!clean" :loading="importing" data-testid="import-run" @click="run">{{ text.importAction }}</v-btn>
      </v-card-actions>
    </v-card>
  </MovableDialog>
</template>
