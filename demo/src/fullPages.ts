import type { Component } from "vue";

const files = import.meta.glob<Component>("../full/*.vue", { import: "default" });

/** The whole-page examples, one per file of demo/full/; each is its own screen at `#/full/<slug>`, without the demo frame. */
export const fullPages = Object.entries(files).map(([file, load]) => {
  const name = file.slice(file.lastIndexOf("/") + 1, -".vue".length);
  return { slug: name.toLowerCase(), title: `${name} page`, load };
});
