<script setup lang="ts">
import { held, useFocusWhenRemoved } from "./shell/keepFocus";
import { computed, nextTick, ref, useId } from "vue";

import "./shell/shell.css";
import "./credentials/credentials.css";
import { canRemoveCredential, formatCredentialDate } from "./credentials/credentials";
import type { UiCredential, UiMethod } from "./credentials/credentials";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiTextField from "./UiTextField.vue";

/**
 * The person's passkeys: name, when it was added and last used, Rename (inline, Enter saves, Esc cancels, focus goes back
 * to the Rename button) and Remove. It never calls an API: it emits `rename` (id, new name) and `remove` (id) and the app
 * does the work (ask first with `useConfirm`, and re-check on the server). `other-methods` is how many other ways in the
 * person has (a password, SSO, ...): when the last passkey is the only way in, its Remove button is disabled and the
 * reason is written next to it (not only a greyed button). One passkey with another way in gets a hint to add a second.
 * `methods` adds rows for other sign-in methods (an authenticator app): a set-up one (`created` set; `true` when the date is unknown, then the row says "Set up" and no date) offers Remove
 * (`remove-method`), one not set up offers Set up (`setup-method`); a method counts as a way in unless `wayIn` is
 * `false`, and the same last-way-in rule applies to it and to the passkeys. `renamable` (default `true`) set to `false`
 * leaves Rename out for an app that cannot rename; a credential's optional `detail` is shown as a line under its name.
 * `busy` disables the buttons; `error` shows in an alert. Texts come from `uiShellConfigKey` (`cred*`).
 */
const props = withDefaults(
  defineProps<{
    credentials: readonly UiCredential[];
    methods?: readonly UiMethod[];
    otherMethods?: number;
    renamable?: boolean;
    busy?: boolean;
    error?: string | undefined;
    locale?: string | undefined;
  }>(),
  { methods: () => [], otherMethods: 0, renamable: true, busy: false, error: undefined, locale: undefined },
);
const emit = defineEmits<{ rename: [id: string, label: string]; remove: [id: string]; removeMethod: [id: string]; setupMethod: [id: string] }>();
const text = useShellText();
const uid = useId();
const editing = ref<string | null>(null);
const draft = ref("");
const root = ref<HTMLElement | null>(null);

const isSet = (method: UiMethod): boolean => method.created !== undefined && method.created !== null;
const countsAsWayIn = (method: UiMethod): boolean => isSet(method) && method.wayIn !== false;
const ways = computed(() => props.credentials.length + props.methods.filter(countsAsWayIn).length);
const removable = computed(() => canRemoveCredential(ways.value, props.otherMethods));
const methodRemovable = (method: UiMethod): boolean => !countsAsWayIn(method) || removable.value;
const locale = computed(() => props.locale ?? (document.documentElement.lang || undefined));
const valid = computed(() => draft.value.trim() !== "");

function when(credential: UiCredential): string {
  const added = fmt(text.credCreated, { n: formatCredentialDate(credential.created, locale.value) });
  const used = credential.lastUsed === null || credential.lastUsed === undefined ? text.credNeverUsed : fmt(text.credLastUsed, { n: formatCredentialDate(credential.lastUsed, locale.value) });
  return `${added} · ${used}`;
}

function methodWhen(method: UiMethod): string {
  const created = method.created;
  if (created === undefined || created === null) return text.credMethodNotSet;
  if (created === true) return text.credMethodIsSetUp;
  return fmt(text.credCreated, { n: formatCredentialDate(created, locale.value) });
}

function start(credential: UiCredential): void {
  editing.value = credential.id;
  draft.value = credential.label;
}

async function stop(id: string): Promise<void> {
  editing.value = null;
  await nextTick();
  root.value?.querySelector<HTMLElement>(`[data-rename="${CSS.escape(id)}"]`)?.focus();
}

async function save(id: string): Promise<void> {
  if (!valid.value || props.busy) return;
  emit("rename", id, draft.value.trim());
  await stop(id);
}
// A removed credential or method takes its buttons with it.
useFocusWhenRemoved(() => [props.credentials.length, props.methods.length], () => root.value);
</script>

<template>
  <section ref="root" class="ui-creds" :aria-label="text.credList" :aria-busy="busy">
    <ul v-if="credentials.length > 0" class="ui-creds__list">
      <li v-for="credential in credentials" :key="credential.id" class="ui-creds__item" data-testid="credential-row">
        <form v-if="editing === credential.id" class="ui-creds__edit" @submit.prevent="save(credential.id)" @keydown.esc.stop="stop(credential.id)">
          <UiTextField v-model="draft" :label="text.credName" :hint="text.credNameHint" maxlength="64" icon="none" autofocus required />
          <button type="submit" class="ui-btn" v-bind="held(busy || !valid)">{{ text.credSave }}</button>
          <button type="button" class="ui-btn" @click="stop(credential.id)">{{ text.cancel }}</button>
        </form>
        <template v-else>
          <div class="ui-creds__main">
            <strong class="ui-creds__name">{{ credential.label }}</strong>
            <span v-if="credential.detail !== undefined && credential.detail !== ''" class="ui-creds__when" data-testid="credential-detail">{{ credential.detail }}</span>
            <span class="ui-creds__when">{{ when(credential) }}</span>
          </div>
          <div class="ui-creds__actions">
            <button v-if="renamable" type="button" class="ui-btn" :data-rename="credential.id" :aria-label="fmt(text.credRenameFor, { n: credential.label })" v-bind="held(busy)" @click="start(credential)">{{ text.credRename }}</button>
            <button
              type="button"
              class="ui-btn"
              :aria-label="fmt(text.credRemoveFor, { n: credential.label })"
              :aria-describedby="removable ? undefined : `${uid}-last`"
              v-bind="held(busy || !removable)"
              data-testid="credential-remove"
              @click="emit('remove', credential.id)"
            >{{ text.credRemove }}</button>
          </div>
        </template>
      </li>
    </ul>
    <p v-else-if="methods.length === 0" class="ui-creds__empty">{{ text.credEmpty }}</p>
    <ul v-if="methods.length > 0" class="ui-creds__list">
      <li v-for="method in methods" :key="method.id" class="ui-creds__item" data-testid="method-row">
        <div class="ui-creds__main">
          <strong class="ui-creds__name">{{ method.label }}</strong>
          <span class="ui-creds__when">{{ methodWhen(method) }}</span>
        </div>
        <div class="ui-creds__actions">
          <button
            v-if="!isSet(method)"
            type="button"
            class="ui-btn"
            :aria-label="fmt(text.credMethodSetUpFor, { n: method.label })"
            v-bind="held(busy)"
            data-testid="method-setup"
            @click="emit('setupMethod', method.id)"
          >{{ text.credMethodSetUp }}</button>
          <button
            v-else
            type="button"
            class="ui-btn"
            :aria-label="fmt(text.credRemoveFor, { n: method.label })"
            :aria-describedby="methodRemovable(method) ? undefined : `${uid}-last`"
            v-bind="held(busy || !methodRemovable(method))"
            data-testid="method-remove"
            @click="emit('removeMethod', method.id)"
          >{{ text.credRemove }}</button>
        </div>
      </li>
    </ul>
    <p v-if="!removable && ways > 0" :id="`${uid}-last`" class="ui-creds__note" data-testid="credential-last-way">{{ text.credLastWay }}</p>
    <p v-else-if="credentials.length === 1 && methods.length === 0" class="ui-creds__note" role="status" data-testid="credential-add-second">{{ text.credAddSecond }}</p>
    <p v-if="error" class="ui-creds__error" role="alert" data-testid="credential-error">{{ error }}</p>
  </section>
</template>
