import type { InjectionKey, Ref } from "vue";

/** What a `UiAccordion` shares with the `UiCollapsible` sections inside it. */
export interface AccordionContext {
  openName: Ref<string | null>;
  open: (name: string | null) => void;
}

export const accordionKey: InjectionKey<AccordionContext> = Symbol("ui-accordion");
