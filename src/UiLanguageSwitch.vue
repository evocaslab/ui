<script setup lang="ts">
import { computed, inject } from "vue";

import ChoiceControl from "./theme/ChoiceControl.vue";
import type { ChoiceOption } from "./theme/ChoiceControl.vue";
import { ICON_TRANSLATE } from "./theme/icons";
import type { LocaleOption } from "./locale/locale";
import { localeDirection, shortLocaleName } from "./locale/locale";
import { DEFAULT_LOCALE_TEXT, uiLocaleConfigKey } from "./locale/localeText";

/**
 * Pick the language from `locales` (`{ code, label, short?, flag?, dir? }`; label in its own language), bound with
 * `v-model`; it hides itself when fewer than two are offered. `variant="menu"` (the default) is a button with a
 * translate icon and the current short name ("Eng"), opening a menu of the full native names (each with its `lang`, and
 * `dir` for right-to-left ones) and a check on the current one; `"segmented"` is the inline radio group; `"auto"`
 * scales with the number of languages: segmented up to `segmentedMax` (default 4), a menu above it, and a filter field
 * in the menu from `searchMin` options (default 12). `searchable` forces the filter on or off whatever the count.
 * `flags` (off by default) draws a small decorative flag from each option's `flag` region; it is `aria-hidden`, the
 * native name always stays, and an option without a region (or one the lib cannot draw) shows none: a language is not a
 * country, so the app opts in and chooses (see docs/decisions/0001-language-picker.md). The short name is `short`, else the first three
 * letters of the label. Use with `useLocale`. The caption and the filter texts come from `uiLocaleConfigKey` or the
 * `label` prop (a getter or reactive `text`
 * in the config follows a language change). Test ids: `language-switch` and `language-switch-<code>`. `compact` hides the segmented caption visually (it stays the group's legend for screen readers).
 */
const props = withDefaults(
  defineProps<{
    locales: readonly LocaleOption[];
    label?: string;
    compact?: boolean;
    variant?: "menu" | "segmented" | "auto";
    flags?: boolean;
    /** `variant="auto"`: the most options still shown as the inline group. */
    segmentedMax?: number;
    /** Filter field from this many options (menu); `searchable` overrides. */
    searchMin?: number;
    searchable?: boolean | "auto";
  }>(),
  { compact: false, variant: "menu", flags: false, segmentedMax: 4, searchMin: 12, searchable: "auto" },
);
const model = defineModel<string>({ required: true });
// The config is read inside the computed, so a reactive or getter `text` follows a language change.
const config = inject(uiLocaleConfigKey, {});
const texts = computed(() => ({ ...DEFAULT_LOCALE_TEXT, ...config.text }));
const caption = computed(() => props.label ?? texts.value.label);
const resolved = computed<"menu" | "segmented">(() =>
  props.variant === "auto" ? (props.locales.length <= props.segmentedMax ? "segmented" : "menu") : props.variant,
);
const withFilter = computed(() => resolved.value === "menu" && (props.searchable === "auto" ? props.locales.length >= props.searchMin : props.searchable));
const options = computed<ChoiceOption<string>[]>(() =>
  props.locales.map((option) => {
    const dir = localeDirection(option);
    return {
      value: option.code,
      label: option.label,
      lang: option.code,
      short: shortLocaleName(option),
      ...(dir === undefined ? {} : { dir }),
      ...(option.flag === undefined ? {} : { flag: option.flag }),
    };
  }),
);
</script>

<template>
  <ChoiceControl
    v-if="locales.length > 1"
    v-model="model"
    class="ui-language-switch"
    :class="{ 'ui-language-switch--compact': compact }"
    :options="options"
    :variant="resolved"
    :caption="caption"
    :hide-caption="compact"
    :button-icon="ICON_TRANSLATE"
    button-text
    :flags="flags"
    :searchable="withFilter"
    :filter-label="texts.filter"
    :no-match-text="texts.noMatch"
    test-id="language-switch"
  />
</template>
