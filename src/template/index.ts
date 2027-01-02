// `@evocaslab/ui/template`: one template language for apps, a small part of Jinja. No dependency, no code made from
// text. `cases.json` beside this file is the record of what it does.
export { parse } from "./parse";
export type { ParseOptions } from "./parse";
export { render } from "./render";
export type { Filter, Rendered, RenderOptions } from "./render";
export { check } from "./check";
export type { TemplateCheck, TemplateFieldInfo, UnknownField } from "./check";
export { insertionFor } from "./insert";
export { LAYOUT_MARKS, layOut, stripMarks, textWidth } from "./layout";
export type { LayoutOptions } from "./layout";
export { Decimal, decimal, defaultFormat } from "./value";
export type { Format, Written } from "./value";
export type { MistakeKey, Place, Template, TemplateMistake } from "./types";
