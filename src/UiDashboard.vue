<script setup lang="ts">
import { computed, nextTick, ref, useId } from "vue";

import "./dashboard/dashboard.css";
import DashboardMenu from "./dashboard/DashboardMenu.vue";
import DashboardPeriodBar from "./dashboard/DashboardPeriodBar.vue";
import { gridFor, packRows, resolveLayout, type DashboardDefinition, type DashboardLayout, type DashboardWidget, type WidgetSize } from "./dashboard/layout";
import type { DashboardPeriod } from "./dashboard/period";
import type { Dashboard } from "./dashboard/useDashboard";
import { useDashboardPeriod } from "./dashboard/useDashboardPeriod";
import { useRoom } from "./layouts/useRoom";
import { fmt } from "./lists/listText";
import { useShellText } from "./shell/shellText";
import UiActionButton from "./UiActionButton.vue";

/**
 * A dashboard drawn from data: the app gives the widgets it allows (`definition`) and one slot per widget id (slot prop
 * `size`); `layout` is what a person saved, ids and sizes only, and without it the app's order is used. Rows are packed
 * to the dashboard's own width, so no row has a hole and the order on screen is the Tab order. A saved widget the app
 * does not know is left out with a note, never an error. With `dashboard` (`useDashboard`) a person can change it:
 * "Edit dashboard" shows Earlier, Later, size and Hide on each widget, the hidden widgets, Reset, Cancel and Save, all
 * by button or radio, so no drag is needed; widget bodies are inert meanwhile. `layout` is then not used. Beside it,
 * "Saved dashboards" is the saved views' menu: open one or the app's own (always first), set the default, remove, and
 * "Save as" a new name. With `definition.controls` a bar sets one period and comparison with the days just before it;
 * every slot gets them as `period` (`token`, `from`, `to`, `compare`). With vue-router they are in the address
 * (`?d=<name>&d.period=…&d.cmp=prev|none`, only what differs from the open dashboard; other keys stay), and a saved
 * dashboard keeps them. A name in `d` that no dashboard has shows a note and the default one. With `views` in
 * `useDashboard` (`dashboardViews`), a saved view of a list is a tile the library draws itself: its total, or its top
 * rows, with the view's filter and sort; a removed view leaves a note. The period bar does not change these tiles.
 */
const props = defineProps<{ definition: DashboardDefinition; label: string; layout?: DashboardLayout | undefined; dashboard?: Dashboard | undefined }>();
defineSlots<Record<string, (props: { size: WidgetSize; period: DashboardPeriod | undefined }) => unknown>>();
const text = useShellText();
// Opt-in, once: without `controls` the dashboard touches neither the router nor the address.
const bar = props.definition.controls === undefined ? undefined : useDashboardPeriod(props.definition.controls, props.dashboard);
const root = ref<HTMLElement | null>(null);
const room = useRoom(root);
const uid = useId();

const resolved = computed(() =>
  props.dashboard === undefined ? resolveLayout(props.definition, props.layout) : resolveLayout(props.dashboard.current.value, props.dashboard.layout.value),
);
const editing = computed(() => props.dashboard?.editing.value === true);
// One column until the box is measured: nothing can stick out.
const width = computed(() => room.value ?? 0);
const columns = computed(() => gridFor(width.value).columns);
const items = computed(() => {
  const spans = packRows(resolved.value.placed, width.value);
  return resolved.value.placed.map((placed, i) => ({ ...placed, span: spans[i] ?? 1, tile: props.dashboard?.tile(placed.widget.id) }));
});
const hidden = computed(() => props.dashboard?.hidden.value ?? []);

const sizeName = (size: WidgetSize): string => ({ s: text.dashboardSizeS, m: text.dashboardSizeM, l: text.dashboardSizeL, full: text.dashboardSizeFull })[size];

const said = ref("");

/** Focus the control `act` (of widget `id`) once the change is drawn: a moved or removed element loses the focus. */
async function focusOn(act: string, id = ""): Promise<void> {
  await nextTick();
  const controls = [...(root.value?.querySelectorAll<HTMLElement>("[data-act]") ?? [])];
  controls.find((el) => el.dataset["act"] === act && (el.dataset["for"] ?? "") === id)?.focus();
}

function start(): void {
  said.value = "";
  props.dashboard?.edit();
  void focusOn("save");
}

function leave(save: boolean): void {
  if (save) props.dashboard?.save(text.dashboardMine);
  else props.dashboard?.cancel();
  void focusOn("edit");
}

const position = (id: string): number => resolved.value.placed.findIndex((placed) => placed.widget.id === id);

function move(widget: DashboardWidget, step: -1 | 1): void {
  const to = position(widget.id) + step;
  if (to < 0 || to >= resolved.value.placed.length) return;
  props.dashboard?.move(widget.id, step);
  said.value = fmt(text.dashboardPosition, { name: widget.title, n: to + 1, count: resolved.value.placed.length });
  void focusOn(step < 0 ? "earlier" : "later", widget.id);
}

function resize(widget: DashboardWidget, size: WidgetSize): void {
  props.dashboard?.resize(widget.id, size);
  said.value = fmt(text.dashboardSized, { name: widget.title, size: sizeName(size) });
}

function hide(widget: DashboardWidget): void {
  const at = position(widget.id);
  const next = resolved.value.placed[at + 1] ?? resolved.value.placed[at - 1];
  props.dashboard?.hide(widget.id);
  said.value = fmt(text.dashboardWasHidden, { name: widget.title });
  if (next === undefined) void focusOn("add", widget.id);
  else void focusOn("earlier", next.widget.id);
}

function show(widget: DashboardWidget): void {
  props.dashboard?.show(widget.id);
  said.value = fmt(text.dashboardAdded, { name: widget.title });
  void focusOn("earlier", widget.id);
}
</script>

<template>
  <div ref="root" class="ui-dashboard">
    <div v-if="dashboard !== undefined" class="ui-dashboard__bar">
      <template v-if="editing">
        <UiActionButton data-act="reset" @click="dashboard.reset()">{{ text.dashboardReset }}</UiActionButton>
        <UiActionButton data-act="cancel" @click="leave(false)">{{ text.dashboardCancel }}</UiActionButton>
        <UiActionButton data-act="save" variant="primary" icon="save" @click="leave(true)">{{ text.dashboardSave }}</UiActionButton>
      </template>
      <template v-else>
        <!-- Not while editing: opening or removing there would drop the draft unasked. -->
        <DashboardMenu :dashboard="dashboard" />
        <UiActionButton data-act="edit" icon="edit" :disabled="!dashboard.editable.value" @click="start">{{ text.dashboardEdit }}</UiActionButton>
      </template>
    </div>
    <DashboardPeriodBar v-if="bar?.period.value !== undefined" :period="bar.period.value" :presets="bar.presets" @period="bar.setPeriod" @compare="bar.setCompare" />
    <p v-if="typeof bar?.unknown.value === 'string'" class="ui-dashboard__note" role="status">{{ fmt(text.dashboardNoSuchName, { name: bar.unknown.value }) }}</p>
    <p v-if="dashboard?.newer.value === true" class="ui-dashboard__note" role="status">{{ text.dashboardNewer }}</p>
    <p v-if="dashboard !== undefined && dashboard.error.value !== null" class="ui-dashboard__note" role="alert">{{ text.dashboardNotSaved }}</p>
    <p v-if="resolved.unknown.length > 0" class="ui-dashboard__note" role="status">{{ text.dashboardUnknown }}</p>
    <ul class="ui-dashboard__grid" :aria-label="label" :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }">
      <li
        v-for="item in items"
        :key="item.widget.id"
        class="ui-dashboard__item"
        :class="{ 'ui-dashboard__item--editing': editing }"
        :data-widget="item.widget.id"
        :style="{ gridColumn: `span ${item.span}` }"
      >
        <div v-if="editing" class="ui-dashboard__tools">
          <p class="ui-dashboard__title">{{ item.widget.title }}</p>
          <UiActionButton
            data-act="earlier"
            :data-for="item.widget.id"
            :aria-label="fmt(text.dashboardEarlierOf, { name: item.widget.title })"
            :aria-disabled="position(item.widget.id) === 0 ? 'true' : undefined"
            @click="move(item.widget, -1)"
          >
            {{ text.dashboardEarlier }}
          </UiActionButton>
          <UiActionButton
            data-act="later"
            :data-for="item.widget.id"
            :aria-label="fmt(text.dashboardLaterOf, { name: item.widget.title })"
            :aria-disabled="position(item.widget.id) === items.length - 1 ? 'true' : undefined"
            @click="move(item.widget, 1)"
          >
            {{ text.dashboardLater }}
          </UiActionButton>
          <UiActionButton data-act="hide" :data-for="item.widget.id" :aria-label="fmt(text.dashboardHideOf, { name: item.widget.title })" @click="hide(item.widget)">
            {{ text.dashboardHide }}
          </UiActionButton>
          <fieldset v-if="item.widget.sizes.length > 1" class="ui-dashboard__sizes">
            <legend>{{ fmt(text.dashboardSizeOf, { name: item.widget.title }) }}</legend>
            <label v-for="size in item.widget.sizes" :key="size">
              <input type="radio" :name="`${uid}-${item.widget.id}`" :value="size" :checked="item.size === size" @change="resize(item.widget, size)" />
              {{ sizeName(size) }}
            </label>
          </fieldset>
        </div>
        <div class="ui-dashboard__body" :inert="editing || undefined">
          <component :is="item.tile.list.component" v-if="item.tile !== undefined" :list="item.tile.list" :name="item.tile.name" :show="item.tile.show" />
          <slot v-else :name="item.widget.id" :size="item.size" :period="bar?.period.value" />
        </div>
      </li>
    </ul>
    <div v-if="editing && hidden.length > 0" class="ui-dashboard__hidden" role="group" :aria-label="text.dashboardHidden">
      <p>{{ text.dashboardHidden }}</p>
      <UiActionButton v-for="entry in hidden" :key="entry.widget.id" data-act="add" :data-for="entry.widget.id" @click="show(entry.widget)">
        {{ fmt(entry.isNew ? text.dashboardAddNew : text.dashboardAdd, { name: entry.widget.title }) }}
      </UiActionButton>
    </div>
    <p v-if="dashboard !== undefined" class="ui-dashboard__said" role="status">{{ said }}</p>
  </div>
</template>
