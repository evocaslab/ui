<script setup lang="ts">
import "./dialogActions.css";
import "./shell/shell.css";
import { useDialogConfig } from "./dialogs/dialogText";
import DialogTitle from "./DialogTitle.vue";
import MovableDialog from "./MovableDialog.vue";
import type { DetailSection } from "./dialogs/details";
import { useUiIcons, vuetifyIcon } from "./icons";
import { useShellText } from "./shell/shellText";

/**
 * A read-only view of one entity in titled sections of label/value rows (`DetailSection[]`): a value is text, a link
 * (`href`; an address outside this page opens in a new tab) or chips; an empty one reads "Not set". Movable and
 * expandable by its title. Slots: `extra` (above the sections), `after` (below), `actions` (before Close) and `link`
 * (scope `{ href, label, external }`; replaces the plain `<a>` so an app can render its router link for in-app addresses).
 */
withDefaults(defineProps<{ title: string; subtitle?: string | undefined; icon?: string | undefined; sections: readonly DetailSection[] }>(), {
  subtitle: undefined,
  icon: undefined,
});
const open = defineModel<boolean>({ required: true });
const text = useShellText();
const { icons } = useDialogConfig();
const resolve = useUiIcons();
const draw = (icon: string) => vuetifyIcon(resolve(icon));
const SAFE_SCHEME = /^(?:https?|mailto|tel):/iu;
const external = (href: string): boolean => /^[a-z][a-z0-9+.-]*:/iu.test(href);
/** A value links only to a relative address or a safe scheme; `javascript:` and `data:` render as plain text. */
const linkable = (href: string): boolean => !external(href) || SAFE_SCHEME.test(href);
</script>

<template>
  <MovableDialog v-model="open" name="details" max-width="600">
    <v-card data-testid="details-dialog">
      <DialogTitle :subtitle="subtitle" :icon="icon ?? icons.info">{{ title }}</DialogTitle>
      <v-card-text>
        <slot name="extra" />
        <section v-for="section in sections" :key="section.key" class="ui-details__section" :aria-labelledby="`ui-details-${section.key}`" :data-testid="`details-${section.key}`">
          <h3 :id="`ui-details-${section.key}`" class="ui-details__title">
            <v-icon v-if="section.icon" :icon="draw(section.icon)" size="small" aria-hidden="true" />
            {{ section.title }}
          </h3>
          <dl class="ui-details__rows">
            <div v-for="row in section.rows" :key="row.label" class="ui-details__row">
              <dt>{{ row.label }}</dt>
              <dd>
                <span v-if="row.chips !== undefined && row.chips.length > 0" class="ui-details__chips">
                  <v-chip v-for="chip in row.chips" :key="chip" size="small" variant="tonal">{{ chip }}</v-chip>
                </span>
                <template v-else-if="row.value !== undefined && row.value !== ''">
                  <slot v-if="row.href !== undefined && linkable(row.href)" name="link" :href="row.href" :label="row.value" :external="external(row.href)">
                    <a :href="row.href" :target="external(row.href) ? '_blank' : undefined" :rel="external(row.href) ? 'noopener noreferrer' : undefined">{{ row.value }}</a>
                  </slot>
                  <template v-else>{{ row.value }}</template>
                </template>
                <span v-else class="ui-details__empty">{{ text.detailsEmpty }}</span>
              </dd>
            </div>
          </dl>
        </section>
        <slot name="after" />
      </v-card-text>
      <v-card-actions class="ui-dialog-actions">
        <slot name="actions" />
        <v-spacer />
        <v-btn data-testid="details-close" @click="open = false">{{ text.close }}</v-btn>
      </v-card-actions>
    </v-card>
  </MovableDialog>
</template>
