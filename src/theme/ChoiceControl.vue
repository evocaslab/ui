<script setup lang="ts" generic="T extends string">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId } from "vue";

import "./theme.css";
import { vSaid } from "../shell/announce";
import LocaleFlag from "../locale/LocaleFlag.vue";
import { ICON_CHECK, ICON_CHEVRON_DOWN } from "./icons";

/**
 * Internal: one choice among a few, shown as a compact menu button (`variant="menu"`, the APG menu button pattern with
 * `menuitemradio` items) or as an inline radio group (`variant="segmented"`). Used by `UiThemeSwitch` and
 * `UiLanguageSwitch`; not exported.
 */
export interface ChoiceOption<V extends string> {
  value: V;
  label: string;
  /** 24x24 icon path. */
  icon?: string;
  /** Language of the label, when it differs from the page. */
  lang?: string;
  /** Short text for the segmented variant and the menu button (defaults to the label). */
  short?: string;
  /** Writing direction of the label, set only for right-to-left text. */
  dir?: "ltr" | "rtl";
  /** Region of the decorative flag; drawn only when `flags` is on. */
  flag?: string;
}

const props = defineProps<{
  options: readonly ChoiceOption<T>[];
  variant: "menu" | "segmented";
  /** The caption: the legend of the segmented group, the first part of the button's name. */
  caption: string;
  /** Hide the caption visually (segmented). */
  hideCaption?: boolean;
  /** Icon of the menu button; the current option's icon when omitted. */
  buttonIcon?: string;
  /** Show the current option's short text next to the button icon. */
  buttonText?: boolean;
  /** Draw each option's `flag` (decorative; the text stays). */
  flags?: boolean;
  /** Menu only: a filter field above the list. */
  searchable?: boolean;
  /** Name of the filter field. */
  filterLabel?: string;
  /** Shown when the filter matches nothing. */
  noMatchText?: string;
  /** `data-testid` of the menu button (or the segmented group); each option is `<testId>-<value>`. */
  testId: string;
}>();
const model = defineModel<T>({ required: true });
const query = ref("");
const search = ref<HTMLInputElement>();
const list = ref<HTMLElement>();

function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}
const shown = computed(() => {
  const needle = fold(query.value.trim());
  if (!props.searchable || needle === "") return props.options;
  return props.options.filter((option) => fold(`${option.label} ${option.short ?? ""} ${option.value}`).includes(needle));
});

const uid = useId();
const open = ref(false);
const flip = ref(false);
const root = ref<HTMLElement>();
const button = ref<HTMLButtonElement>();
const menu = ref<HTMLElement>();
const name = `ui-choice-${uid}`;
const menuId = `${name}-menu`;

const current = computed(() => props.options.find((option) => option.value === model.value) ?? props.options[0]);
const buttonName = computed(() => `${props.caption}: ${current.value?.label ?? ""}`);
// WCAG 2.5.3: when the button shows text, the name starts with it (voice control says what it sees).
const buttonLabel = computed(() => (props.buttonText ? `${current.value?.short ?? current.value?.label ?? ""}, ${buttonName.value}` : buttonName.value));

function items(): HTMLElement[] {
  return list.value ? [...list.value.querySelectorAll<HTMLElement>("[role=menuitemradio]")] : [];
}
async function openMenu(which: "current" | "first" | "last"): Promise<void> {
  flip.value = false;
  query.value = "";
  open.value = true;
  await nextTick();
  // Near the right edge of the screen the menu grows towards the start instead of leaving the viewport.
  const box = menu.value?.getBoundingClientRect();
  if (box !== undefined && box.right > document.documentElement.clientWidth) flip.value = true;
  const all = items();
  const checked = all.findIndex((item) => item.getAttribute("aria-checked") === "true");
  const target = which === "first" ? all[0] : which === "last" ? all[all.length - 1] : (all[checked] ?? all[0]);
  // A long list opens on its filter field (type to narrow); the current item scrolls into view for the arrows.
  if (props.searchable && which === "current") {
    target?.scrollIntoView?.({ block: "nearest" });
    search.value?.focus();
  } else target?.focus();
}
function close(returnFocus: boolean): void {
  open.value = false;
  if (returnFocus) void nextTick(() => button.value?.focus());
}
function onButtonClick(): void {
  if (open.value) close(false);
  else void openMenu("current");
}
function onButtonKey(event: KeyboardEvent): void {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    void openMenu("first");
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    void openMenu("last");
  }
}
function onFieldKey(event: KeyboardEvent): void {
  // In the filter field only the arrows, Enter, Escape and Tab are the menu's; text keys, Home and End edit the text.
  const all = items();
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    all[event.key === "ArrowDown" ? 0 : all.length - 1]?.focus();
  } else if (event.key === "Enter") {
    event.preventDefault();
    const first = shown.value[0];
    if (first !== undefined) choose(first.value);
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
  } else if (event.key === "Tab") close(false);
}
function onMenuKey(event: KeyboardEvent): void {
  if (event.target === search.value) {
    onFieldKey(event);
    return;
  }
  const all = items();
  const index = all.indexOf(document.activeElement as HTMLElement);
  const move = (next: number): void => {
    event.preventDefault();
    all[(next + all.length) % all.length]?.focus();
  };
  if (event.key === "ArrowDown") move(index + 1);
  else if (event.key === "ArrowUp") {
    if (props.searchable && index === 0) {
      event.preventDefault();
      search.value?.focus();
    } else move(index - 1);
  } else if (event.key === "Home") move(0);
  else if (event.key === "End") move(all.length - 1);
  else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    close(true);
  } else if (event.key === "Tab") close(false);
  else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
    if (props.searchable) {
      // The typed character lands in the filter field.
      search.value?.focus();
      return;
    }
    // Type-ahead: the next item whose label starts with the typed letter.
    const letter = event.key.toLowerCase();
    const order = [...all.slice(index + 1), ...all.slice(0, index + 1)];
    order.find((item) => (item.textContent ?? "").trim().toLowerCase().startsWith(letter))?.focus();
  }
}
function choose(value: T): void {
  model.value = value;
  close(true);
}
function onPointer(event: Event): void {
  if (open.value && event.target instanceof Node && root.value?.contains(event.target) === false) close(false);
}
function onFocusOut(event: FocusEvent): void {
  if (open.value && event.relatedTarget instanceof Node && root.value?.contains(event.relatedTarget) === false) close(false);
}
onMounted(() => document.addEventListener("pointerdown", onPointer));
onBeforeUnmount(() => document.removeEventListener("pointerdown", onPointer));
</script>

<template>
  <div v-if="variant === 'menu'" ref="root" class="ui-choice ui-choice--menu" @focusout="onFocusOut">
    <button
      ref="button"
      type="button"
      class="ui-choice__button"
      :data-testid="testId"
      :aria-label="buttonLabel"
      :title="buttonName"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      @click="onButtonClick"
      @keydown="onButtonKey"
    >
      <svg class="ui-choice__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="buttonIcon ?? current?.icon ?? ICON_CHECK" /></svg>
      <LocaleFlag v-if="flags" :region="current?.flag" />
      <span v-if="buttonText" class="ui-choice__short" :lang="current?.lang" :dir="current?.dir">{{ current?.short ?? current?.label }}</span>
      <svg class="ui-choice__chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_CHEVRON_DOWN" /></svg>
    </button>
    <div v-if="open" :id="menuId" ref="menu" class="ui-choice__menu" :class="{ 'ui-choice__menu--end': flip }" @keydown="onMenuKey">
      <input
        v-if="searchable"
        ref="search"
        v-model="query"
        type="search"
        class="ui-choice__search"
        :aria-label="filterLabel ?? 'Filter'"
        :placeholder="filterLabel"
        autocomplete="off"
        spellcheck="false"
        :aria-controls="`${menuId}-list`"
      />
      <div :id="`${menuId}-list`" ref="list" class="ui-choice__list" role="menu" :aria-label="caption">
        <button
          v-for="option in shown"
          :key="option.value"
          type="button"
          class="ui-choice__item"
          role="menuitemradio"
          :data-testid="`${testId}-${option.value}`"
          :aria-checked="option.value === model"
          tabindex="-1"
          :lang="option.lang"
          :dir="option.dir"
          @click="choose(option.value)"
        >
          <svg v-if="option.icon" class="ui-choice__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="option.icon" /></svg>
          <LocaleFlag v-if="flags" :region="option.flag" />
          <span class="ui-choice__label">{{ option.label }}</span>
          <svg class="ui-choice__check" :class="{ 'ui-choice__check--off': option.value !== model }" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_CHECK" /></svg>
        </button>
      </div>
      <p v-if="searchable && shown.length === 0" class="ui-choice__empty" v-said role="status" aria-live="off">{{ noMatchText ?? "No match" }}</p>
    </div>
  </div>
  <fieldset v-else class="ui-choice ui-choice--segmented" :class="{ 'ui-choice--flags': flags }" :data-testid="testId">
    <legend class="ui-choice__legend" :class="{ 'ui-choice__legend--sr': hideCaption }">{{ caption }}</legend>
    <div class="ui-choice__group">
      <label v-for="option in options" :key="option.value" class="ui-choice__segment" :lang="option.lang" :dir="option.dir" :data-testid="`${testId}-${option.value}`">
        <input v-model="model" type="radio" :name="name" :value="option.value" />
        <svg v-if="option.icon" class="ui-choice__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="option.icon" /></svg>
        <LocaleFlag v-if="flags" :region="option.flag" />
        <span class="ui-choice__segtext">{{ option.short ?? option.label }}</span>
        <svg class="ui-choice__check" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="ICON_CHECK" /></svg>
      </label>
    </div>
  </fieldset>
</template>
