<script setup lang="ts">
import { computed } from "vue";

import "./forms/entity.css";
import type { ColorSwatch } from "./forms/colorField";
import type { EntityField, EntityValues, IconOption } from "./forms/entity";
import { useShellText } from "./shell/shellText";
import UiColorField from "./UiColorField.vue";
import UiEntityMark from "./UiEntityMark.vue";
import UiIconField from "./UiIconField.vue";
import UiTagsField from "./UiTagsField.vue";
import UiTextField from "./UiTextField.vue";

/**
 * Name, description, tags, icon and colour of one entity, with a live preview of its mark. `fields` picks which to show
 * (the values of the others stay as they are; `tags` only when listed there); the length limits come from the app's API
 * contract; `errors` holds the server's messages by field. A colour or emoji typed wrong shows an error, blocks the
 * form's submit and emits `update:invalid`. `ownPicture`, `pick`, `fileUrl`, `pictureBusy` and `pictureMaxSize` work as
 * on `UiIconField`; `tagSuggestions` and `tagCreate` as on `UiTagsField`.
 */
const props = withDefaults(
  defineProps<{
    fields?: readonly EntityField[];
    icons?: readonly IconOption[];
    palette?: readonly ColorSwatch[];
    nameMaxlength?: number | undefined;
    descriptionMaxlength?: number | undefined;
    errors?: Partial<Record<EntityField, string>>;
    disabled?: boolean | undefined;
    readonly?: boolean | undefined;
    ownPicture?: boolean;
    fileUrl?: ((id: string) => string | undefined) | undefined;
    pictureMaxSize?: number | undefined;
    pictureBusy?: boolean;
    tagSuggestions?: readonly string[];
    tagCreate?: boolean;
    tagMaxlength?: number | undefined;
  }>(),
  {
    fields: () => ["name", "description", "icon", "color"],
    icons: () => [],
    palette: () => [],
    nameMaxlength: undefined,
    descriptionMaxlength: undefined,
    errors: () => ({}),
    disabled: undefined,
    readonly: undefined,
    fileUrl: undefined,
    pictureMaxSize: undefined,
    tagSuggestions: () => [],
    tagMaxlength: undefined,
  },
);
const emit = defineEmits<{ "update:invalid": [invalid: boolean]; pick: [file: File] }>();
const model = defineModel<EntityValues>({ required: true });
const text = useShellText();

const bad = { icon: false, color: false };
function report(field: keyof typeof bad, invalid: boolean): void {
  const before = bad.icon || bad.color;
  bad[field] = invalid;
  const after = bad.icon || bad.color;
  if (before !== after) emit("update:invalid", after);
}
/** Only what the app set: an unset attribute lets the field follow a surrounding `<v-form>`. */
const state = computed(() => ({
  ...(props.disabled === undefined ? {} : { disabled: props.disabled }),
  ...(props.readonly === undefined ? {} : { readonly: props.readonly }),
}));

function set(field: Exclude<EntityField, "tags">, value: string): void {
  model.value = { ...model.value, [field]: value };
}
</script>

<template>
  <div class="ui-entity">
    <p class="ui-entity__preview">
      <UiEntityMark :name="model.name" :icon="model.icon" :icons="icons" :file-url="fileUrl" :color="model.color" size="2.5rem" />
      <span><span class="ui-field__sr">{{ text.entityPreview }} </span>{{ model.name }}</span>
    </p>
    <UiTextField
      v-if="fields.includes('name')"
      v-bind="state"
      :model-value="model.name"
      :label="text.entityName"
      icon="none"
      name="name"
      :maxlength="nameMaxlength"
      :counter="nameMaxlength !== undefined"
      :error="errors.name"
      @update:model-value="set('name', $event)"
    />
    <UiTextField
      v-if="fields.includes('description')"
      v-bind="state"
      :model-value="model.description"
      :label="text.entityDescription"
      icon="none"
      name="description"
      multiline
      auto-grow
      :max-rows="10"
      :maxlength="descriptionMaxlength"
      :counter="descriptionMaxlength !== undefined"
      :error="errors.description"
      @update:model-value="set('description', $event)"
    />
    <UiTagsField
      v-if="fields.includes('tags')"
      v-bind="{ ...state, ...(tagMaxlength === undefined ? {} : { maxlength: tagMaxlength }) }"
      :model-value="model.tags ?? []"
      :suggestions="tagSuggestions"
      :create="tagCreate"
      :error="errors.tags"
      @update:model-value="model = { ...model, tags: $event }"
    />
    <UiIconField
      v-if="fields.includes('icon')"
      v-bind="state"
      :model-value="model.icon"
      :icons="icons"
      :error="errors.icon"
      :own-picture="ownPicture"
      :file-url="fileUrl"
      :picture-max-size="pictureMaxSize"
      :picture-busy="pictureBusy"
      @pick="emit('pick', $event)"
      @update:model-value="set('icon', $event)"
      @update:invalid="report('icon', $event)"
    />
    <UiColorField
      v-if="fields.includes('color')"
      v-bind="state"
      :model-value="model.color"
      :palette="palette"
      :error="errors.color"
      @update:model-value="set('color', $event)"
      @update:invalid="report('color', $event)"
    />
  </div>
</template>
