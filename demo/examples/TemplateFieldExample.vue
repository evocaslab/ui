<script setup lang="ts">
import { computed, ref } from "vue";

import { UiTemplateField, TEMPLATE_FIELD_TEXT, TEMPLATE_FIELD_TEXT_UK } from "@evocaslab/ui";
import { check, insertionFor, LAYOUT_MARKS, layOut, render, type TemplateFieldInfo } from "@evocaslab/ui/template";

// Your own data: plain values. Take the layout marks out of text a person typed (`stripMarks`).
const data = {
  customer: "Ada",
  note: "",
  total: { count: 3 },
  items: [
    { name: "Green tea", count: 2 },
    { name: "Coffee beans", count: 1 },
  ],
  ...LAYOUT_MARKS,
};
const fields: TemplateFieldInfo[] = [
  { name: "customer", title: "Customer", value: data.customer },
  { name: "note", title: "Note", value: data.note },
  { name: "total.count", title: "Things ordered", value: data.total.count },
  { name: "items[].name", title: "Item" },
  { name: "items[].count", title: "How many" },
  { name: "center", title: "Centre the line" },
  { name: "fill", title: "Push the rest right" },
];

const template = ref(
  ["{{ center }}Order for {{ customer }}", "", "{% for item in items %}", "{{ item.name }}{{ fill }}{{ item.count }}", "{% endfor %}", "", "Together: {{ total.count }}"].join("\n"),
);
const result = computed(() => check(template.value, fields));
const preview = computed(() => {
  const made = render(template.value, data);
  return "text" in made ? layOut(made.text) : undefined;
});

const ukrainian = ref(false);
const text = computed(() => (ukrainian.value ? TEMPLATE_FIELD_TEXT_UK : TEMPLATE_FIELD_TEXT));
</script>

<template>
  <div data-demo-state="template-field">
    <label><input v-model="ukrainian" type="checkbox" /> Ukrainian words</label>
    <UiTemplateField
      v-model="template"
      label="Message template"
      hint="A line break right after a tag like {% endfor %} is dropped."
      :fields="fields"
      :result="result"
      :preview="preview"
      :insertion="insertionFor"
      :text="text"
    />
  </div>
</template>
