<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useFocusWhenRemoved } from "./shell/keepFocus";
import "./shell/shell.css";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import { useWhatsNew } from "./shell/version";
import type { ChangelogVersion } from "./shell/version";
import type { KeyValueStorage } from "./lists/storage";

/**
 * The changelog entries newer than the version this browser last saw (`parseChangelog` builds `versions`), up to the
 * running `current` one. Dismissing it remembers `current` in localStorage (`ui.whatsnew.v1.<storageKey>`), so the
 * entries are not shown again; a browser that has never seen the app sees nothing. Nothing renders when there is
 * nothing new. The inputs are read once, when the component is created. `lastSeen` overrides the remembered value (tests, a server-side value).
 */
const props = withDefaults(
  defineProps<{
    versions: readonly ChangelogVersion[];
    current: string;
    storageKey?: string;
    lastSeen?: string | undefined;
    storage?: KeyValueStorage | undefined;
  }>(),
  { storageKey: "app", lastSeen: undefined, storage: undefined },
);
const emit = defineEmits<{ seen: [version: string] }>();
const text = useShellText();
const news = useWhatsNew({ versions: props.versions, current: props.current, storageKey: props.storageKey, lastSeen: props.lastSeen, storage: props.storage });

// "Done" removes the whole section, and itself with it.
const box = useTemplateRef<HTMLElement>("box");
useFocusWhenRemoved(() => news.entries.value.length, () => box.value);
function done(): void {
  news.markSeen();
  emit("seen", props.current);
}
</script>

<template>
  <section v-if="news.entries.value.length > 0" ref="box" class="ui-whatsnew" :aria-label="text.whatsNew">
    <h2 class="ui-whatsnew__title">{{ text.whatsNew }}</h2>
    <article v-for="entry in news.entries.value" :key="entry.version">
      <h3>{{ fmt(text.whatsNewVersion, { n: entry.version }) }}<template v-if="entry.date !== undefined"> · {{ entry.date }}</template></h3>
      <template v-for="section in entry.sections" :key="section.title">
        <h4>{{ section.title }}</h4>
        <ul>
          <li v-for="(item, index) in section.items" :key="index">{{ item }}</li>
        </ul>
      </template>
    </article>
    <button type="button" class="ui-btn ui-whatsnew__done" @click="done">{{ text.whatsNewDone }}</button>
  </section>
</template>
