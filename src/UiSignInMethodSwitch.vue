<script setup lang="ts">
import "./shell/shell.css";
import "./credentials/credentials.css";
import { useId } from "vue";

import type { SignInFactor } from "./credentials/credentials";
import { useShellText } from "./shell/shellText";

/**
 * Picks which second factor to use at sign-in: a radio group (a `<fieldset>` with a legend, native radios, so the arrow
 * keys move between them) of `methods` in their order, bound with `v-model`. With one method or none it renders
 * nothing: the app shows that method's form. The app renders the chosen method's form itself. Texts come from
 * `uiShellConfigKey` (`factorMethod`, `factorPasskey`, `factorTotp`, `factorRecovery`); `legend` overrides the legend.
 */
withDefaults(defineProps<{ methods: readonly SignInFactor[]; legend?: string | undefined; disabled?: boolean }>(), { legend: undefined, disabled: false });
const method = defineModel<SignInFactor | undefined>();
const text = useShellText();
const uid = useId();

const LABELS = { passkey: "factorPasskey", totp: "factorTotp", recovery: "factorRecovery" } as const;
</script>

<template>
  <fieldset v-if="methods.length > 1" class="ui-stepup__methods ui-factor-switch" data-testid="sign-in-method-switch">
    <legend>{{ legend ?? text.factorMethod }}</legend>
    <label v-for="m in methods" :key="m" class="ui-stepup__method">
      <input v-model="method" type="radio" :name="`${uid}-factor`" :value="m" :disabled="disabled" :data-testid="`sign-in-method-${m}`" />
      {{ text[LABELS[m]] }}
    </label>
  </fieldset>
</template>
