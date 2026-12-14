<script setup lang="ts">
import { computed, inject } from "vue";

import ChoiceControl from "./theme/ChoiceControl.vue";
import type { ChoiceOption } from "./theme/ChoiceControl.vue";
import { ICON_MONITOR, ICON_MOON, ICON_SUN } from "./theme/icons";
import { THEME_PREFERENCES } from "./theme/theme";
import type { ThemePreference } from "./theme/theme";
import { DEFAULT_THEME_TEXT, uiThemeConfigKey } from "./theme/themeText";
import type { ThemeText } from "./theme/themeText";

/**
 * Light, dark or follow the system, bound with `v-model`. `variant="menu"` (the default) is one icon button that shows
 * the current mode (sun, moon or monitor) and opens a menu of radio items with a check on the current one; `"segmented"`
 * is the inline group (icon, label, filled and checked when chosen; icon only on a narrow screen). Texts come from
 * `uiThemeConfigKey` or the `text` prop
 * (a getter or reactive `text` in the config follows a language change). Test ids: `theme-switch` (the button or the
 * group) and `theme-switch-light`, `-dark`, `-system`. Use with `useTheme`: `v-model="theme.preference.value"` plus
 * `@update:model-value="theme.setPreference"`.
 */
const props = withDefaults(defineProps<{ text?: Partial<ThemeText>; variant?: "menu" | "segmented" }>(), { variant: "menu" });
const model = defineModel<ThemePreference>({ default: "system" });
// The config is read inside the computed, so a reactive or getter `text` follows a language change.
const config = inject(uiThemeConfigKey, {});
const labels = computed(() => ({ ...DEFAULT_THEME_TEXT, ...config.text, ...props.text }));
const icons: Record<ThemePreference, string> = { light: ICON_SUN, dark: ICON_MOON, system: ICON_MONITOR };
const options = computed<ChoiceOption<ThemePreference>[]>(() =>
  THEME_PREFERENCES.map((value) => ({ value, label: labels.value[value], icon: icons[value] })),
);
</script>

<template>
  <ChoiceControl v-model="model" class="ui-theme-switch" test-id="theme-switch" :options="options" :variant="variant" :caption="labels.label" />
</template>
