<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";

import "./forms/entity.css";
import { EMOJI_CHOICES, EMOJI_PREFIX, emojiOf, fileIdOf, isOneEmoji } from "./forms/entity";
import type { IconOption } from "./forms/entity";
import { givenMessages, type UiFieldProps } from "./forms/fieldProps";
import { useFieldRules, useFieldState } from "./forms/useFieldRules";
import { useSubmitBlock } from "./forms/useSubmitBlock";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiEntityMark from "./UiEntityMark.vue";
import UiFileInput from "./UiFileInput.vue";
import UiIcon from "./UiIcon.vue";
import UiTabs from "./UiTabs.vue";
import UiTextField from "./UiTextField.vue";

/**
 * Pick one icon, or none (`""`), from up to three tabs: the app's preset list (a search box over a grid of native radio
 * buttons, each with its icon and name) and emoji (a grid, and a box for any other one). The model is the stored text:
 * a preset's `value` (`static:<name>`) or `emoji:<one emoji>`. Without `icons` there is no preset tab. With `ownPicture`
 * a third tab takes a picture file: the field only emits `pick`; the app uploads it (`pictureBusy` meanwhile) and sets
 * the model to `file:<id>`, drawn through `fileUrl(id)`. Text in the
 * box that is not one emoji shows an error, blocks the form's submit and emits `update:invalid`. The app passes `icons`
 * with names in its language; the other texts come from `uiShellConfigKey`; `label` replaces the legend.
 * `hint`, `error`, `errors`, `invalid`, `rules` (they get the model) and `validateOn` work as on `UiTextField`; `validate()`
 * and `resetValidation()` are exposed.
 */
const props = withDefaults(
  defineProps<Omit<UiFieldProps<string>, "label"> & {
    icons: readonly IconOption[];
    label?: string | undefined;
    disabled?: boolean | undefined;
    readonly?: boolean | undefined;
    ownPicture?: boolean;
    fileUrl?: ((id: string) => string | undefined) | undefined;
    pictureMaxSize?: number | undefined;
    pictureBusy?: boolean;
  }>(),
  { label: undefined, hint: undefined, error: undefined, errors: undefined, rules: undefined, validateOn: undefined, disabled: undefined, readonly: undefined, fileUrl: undefined, pictureMaxSize: undefined },
);
const model = defineModel<string>({ default: "" });
const emit = defineEmits<{ "update:invalid": [invalid: boolean]; pick: [file: File] }>();
const text = useShellText();
const state = useFieldState(props);
const id = `ui-icons-${useId()}`;

const query = ref("");
const needle = computed(() => query.value.trim().toLocaleLowerCase());
const found = computed(() => props.icons.filter((icon) => icon.name.toLocaleLowerCase().includes(needle.value)));
const options = computed(() => [{ value: "", name: text.iconNone, path: "" }, ...found.value]);
const status = computed(() => {
  if (needle.value === "") return "";
  return found.value.length === 0 ? text.iconNoMatches : fmt(text.iconFound, { n: String(found.value.length) });
});

// Material Design Icons (@mdi/js, Apache 2.0): `mdiShapeOutline`, `mdiEmoticonOutline` and `mdiImageOutline`.
const allTabs = computed(() => [
  { id: "preset", label: text.iconTabPresets, icon: "M11,13.5V21.5H3V13.5H11M9,15.5H5V19.5H9V15.5M12,2L17.5,11H6.5L12,2M12,5.86L10.08,9H13.92L12,5.86M17.5,13C20,13 22,15 22,17.5C22,20 20,22 17.5,22C15,22 13,20 13,17.5C13,15 15,13 17.5,13M17.5,15A2.5,2.5 0 0,0 15,17.5A2.5,2.5 0 0,0 17.5,20A2.5,2.5 0 0,0 20,17.5A2.5,2.5 0 0,0 17.5,15Z" },
  { id: "emoji", label: text.iconTabEmoji, icon: "M12,2C6.48,2 2,6.48 2,12C2,17.52 6.48,22 12,22C17.52,22 22,17.52 22,12C22,6.48 17.52,2 12,2M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M15.5,11A1.5,1.5 0 0,0 17,9.5A1.5,1.5 0 0,0 15.5,8A1.5,1.5 0 0,0 14,9.5A1.5,1.5 0 0,0 15.5,11M8.5,11A1.5,1.5 0 0,0 10,9.5A1.5,1.5 0 0,0 8.5,8A1.5,1.5 0 0,0 7,9.5A1.5,1.5 0 0,0 8.5,11M12,17.5C14.33,17.5 16.31,16.04 17.11,14H6.89C7.69,16.04 9.67,17.5 12,17.5Z" },
  { id: "picture", label: text.iconTabPicture, icon: "M19,19H5V5H19M19,3H5A2,2 0 0,0 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V5A2,2 0 0,0 19,3M13.96,12.29L11.21,15.83L9.25,13.47L6.5,17H17.5L13.96,12.29Z" },
]);
const tabs = computed(() => allTabs.value.filter((one) => (one.id === "preset" ? props.icons.length > 0 : one.id === "emoji" || props.ownPicture)));
const chosenTab = ref<string>();
const tab = computed({
  get: () => {
    const own = fileIdOf(model.value) === undefined ? (emojiOf(model.value) === undefined ? "preset" : "emoji") : "picture";
    const wanted = chosenTab.value ?? own;
    return tabs.value.some((one) => one.id === wanted) ? wanted : "emoji";
  },
  set: (value: string) => {
    chosenTab.value = value;
  },
});

const typed = ref("");
/** The box shows the chosen emoji that has no tile, and forgets its text once the choice changes elsewhere. */
watch(
  model,
  (value) => {
    const emoji = emojiOf(value);
    if (emoji !== typed.value.trim()) typed.value = emoji === undefined || EMOJI_CHOICES.includes(emoji) ? "" : emoji;
  },
  { immediate: true },
);
watch(tab, () => {
  if (!isOneEmoji(typed.value.trim())) typed.value = "";
});
const typedBad = computed(() => !state.disabled.value && !state.readonly.value && typed.value.trim() !== "" && !isOneEmoji(typed.value.trim()));
const emojiId = `ui-emoji-${useId()}`;
const root = useTemplateRef<HTMLFieldSetElement>("root");
useSubmitBlock({ model, inputId: emojiId, root, message: () => (typedBad.value ? text.emojiInvalid : undefined), invalid: (bad) => emit("update:invalid", bad) });

// Registered under the radios' name: a form that looks for the field in error finds the first of them.
const checked = useFieldRules<string>(model, () => props.rules, {
  id,
  external: () => givenMessages(props),
  reset: () => {
    typed.value = "";
    model.value = "";
  },
  validateOn: () => props.validateOn,
  register: props.rules !== undefined,
});
defineExpose({
  validate: (): Promise<string[]> => (typedBad.value ? Promise.resolve([text.emojiInvalid]) : checked.validate()),
  resetValidation: checked.resetValidation,
});
const isInvalid = computed(() => props.invalid || checked.invalid.value);
const describedBy = computed(() => [props.hint ? `${id}-hint` : "", checked.messages.value.length > 0 ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined);

function onEmoji(value: string): void {
  if (state.readonly.value) return;
  typed.value = value;
  const emoji = value.trim();
  if (isOneEmoji(emoji)) model.value = EMOJI_PREFIX + emoji;
  // An emptied box drops the emoji it set, never a tile's or a preset.
  else if (emoji === "" && emojiOf(model.value) !== undefined && !EMOJI_CHOICES.includes(emojiOf(model.value) ?? "")) model.value = "";
}

const picturePanel = useTemplateRef<HTMLDivElement>("picturePanel");
function onFiles(files: File[]): void {
  const file = files[0];
  if (file !== undefined) emit("pick", file);
}
/** The remove button goes with the picture: the focus moves to "Choose a file". */
async function removePicture(): Promise<void> {
  model.value = "";
  await nextTick();
  picturePanel.value?.querySelector("button")?.focus();
}

/** A radio has no `readonly`: cancelling its click (arrow keys click too) keeps the choice. */
function hold(event: Event): void {
  if (state.readonly.value) event.preventDefault();
}
</script>

<template>
  <fieldset ref="root" class="ui-iconfield" :disabled="state.disabled.value" :aria-describedby="describedBy" @focusout="checked.onFocusout">
    <legend class="ui-iconfield__legend">{{ label ?? text.iconLabel }}</legend>
    <UiTabs v-model="tab" :tabs="tabs" :label="label ?? text.iconLabel">
      <template #preset>
        <!-- Enter in the search box must not submit the surrounding form. -->
        <UiTextField v-model="query" kind="search" :label="text.iconSearch" :readonly="false" clearable autocomplete="off" @keydown.enter.prevent />
        <p class="ui-iconfield__status" role="status">{{ status }}</p>
        <div class="ui-iconfield__grid" role="radiogroup" :aria-label="label ?? text.iconLabel" :aria-invalid="isInvalid ? 'true' : undefined">
          <label v-for="option in options" :key="option.value" class="ui-iconfield__tile">
            <input type="radio" class="ui-iconfield__radio" :name="id" :value="option.value" :checked="model === option.value" @click="hold" @change="model = option.value" />
            <UiIcon :path="option.path" size="1.5rem" />
            <span>{{ option.name }}</span>
          </label>
        </div>
      </template>
      <template #emoji>
        <div class="ui-iconfield__grid" role="radiogroup" :aria-label="label ?? text.iconLabel" :aria-invalid="isInvalid ? 'true' : undefined">
          <label class="ui-iconfield__tile">
            <input type="radio" class="ui-iconfield__radio" :name="id" value="" :checked="model === ''" @click="hold" @change="model = ''" />
            <span>{{ text.iconNone }}</span>
          </label>
          <!-- The emoji itself is the radio's name: screen readers say it in their own language. -->
          <label v-for="emoji in EMOJI_CHOICES" :key="emoji" class="ui-iconfield__tile ui-iconfield__tile--emoji">
            <input type="radio" class="ui-iconfield__radio" :name="id" :value="EMOJI_PREFIX + emoji" :checked="model === EMOJI_PREFIX + emoji" @click="hold" @change="model = EMOJI_PREFIX + emoji" />
            <span>{{ emoji }}</span>
          </label>
        </div>
        <UiTextField
          :id="emojiId"
          :model-value="typed"
          :label="text.emojiCustom"
          :readonly="state.readonly.value"
          icon="none"
          autocomplete="off"
          :error="typedBad ? text.emojiInvalid : undefined"
          @update:model-value="onEmoji"
          @keydown.enter.prevent
        />
      </template>
      <template #picture>
        <div ref="picturePanel" class="ui-picture">
          <p v-if="fileIdOf(model) !== undefined" class="ui-picture__current">
            <UiEntityMark :icon="model" :file-url="fileUrl" :label="text.pictureCurrent" size="3rem" />
            <button v-if="!state.readonly.value" type="button" class="ui-btn" @click="removePicture">{{ text.pictureRemove }}</button>
          </p>
          <UiFileInput
            :label="text.iconTabPicture"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            v-bind="pictureMaxSize === undefined ? {} : { maxSize: pictureMaxSize }"
            :busy="pictureBusy"
            :disabled="state.disabled.value || state.readonly.value"
            @add="onFiles"
          />
        </div>
      </template>
    </UiTabs>
    <p v-if="hint" :id="`${id}-hint`" class="ui-field__hint">{{ hint }}</p>
    <div v-if="checked.messages.value.length > 0" :id="`${id}-error`">
      <p v-for="message in checked.messages.value" :key="message" class="ui-iconfield__error">{{ message }}</p>
    </div>
  </fieldset>
</template>
