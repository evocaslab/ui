import { inject, type InjectionKey } from "vue";

import type { ActivityLogLabels } from "./activity/activityLabels";
import type { RunStepsLabels } from "./runSteps";

/**
 * The words of the small parts that belong to no larger group. Apart from `ShellText`, so the light entries (`activity`,
 * `layouts`) do not bring every text of the shell. A part's own prop (`label`, `closeLabel`, ...) wins over these.
 */
export interface PartsText {
  /** `UiLogoLoader`: said while it turns. */
  loading: string;
  /** `UiStatusBar`: the name of its region. */
  status: string;
  /** `UiListDetail`: the name of the detail region. */
  detail: string;
  /** `UiChipFilter`: the tab with every chip, and the name of the tabs. */
  chipsAll: string;
  chipsTabs: string;
  /** `UiHotkeyHelp`, also the key help of `UiSlideDeck`. */
  keysTitle: string;
  keysClose: string;
  /** `UiSetAsStartPage` and `UiStartPageSetting`. */
  startSaved: string;
  startCleared: string;
  startFailed: string;
  /** `UiSlideDeck`; `{n}`, `{total}` and `{title}` are filled in. */
  deckPrevious: string;
  deckNext: string;
  deckDots: string;
  deckAnnouncement: string;
  deckDot: string;
  /** The accessible name of one slide. */
  deckSlide: string;
  /** What a screen reader calls the deck and one slide (`aria-roledescription`). */
  deckRole: string;
  deckSlideRole: string;
  deckKeys: readonly { keys: string; text: string }[];
  /** `UiRunSteps` and `UiActivityLog`; their `labels` prop wins. */
  runSteps: Partial<RunStepsLabels>;
  activity: Partial<ActivityLogLabels>;
  /** `UiDiagram`; what is left out follows the page's language (English or Ukrainian). */
  diagram: Partial<DiagramText>;
}

/** The controls of `UiDiagram`. `{n}`: a box, `{b}` and `{a}`: how many before and after it, `{k}`, `{m}`, `{t}`: a step. */
export interface DiagramText {
  bar: string;
  back: string;
  next: string;
  play: string;
  pause: string;
  zoomIn: string;
  zoomOut: string;
  reset: string;
  fit: string;
  hint: string;
  node: string;
  step: string;
}

export const DEFAULT_PARTS_TEXT: PartsText = {
  loading: "Loading",
  status: "Status",
  detail: "Details",
  chipsAll: "All",
  chipsTabs: "Filter",
  keysTitle: "Keyboard shortcuts",
  keysClose: "Close",
  startSaved: "Saved as your start page.",
  startCleared: "Start page cleared.",
  startFailed: "Could not save the start page.",
  deckPrevious: "Previous slide",
  deckNext: "Next slide",
  deckDots: "Slides",
  deckAnnouncement: "Slide {n} of {total}: {title}",
  deckDot: "Go to slide {n}: {title}",
  deckSlide: "{n} of {total}: {title}",
  deckRole: "carousel",
  deckSlideRole: "slide",
  deckKeys: [
    { keys: "Left, Right, Page Up, Page Down, Space", text: "Previous or next slide" },
    { keys: "Home, End", text: "First or last slide" },
    { keys: "1 to 9", text: "Jump to that slide" },
    { keys: "[ and ]", text: "Previous or next group" },
    { keys: "L", text: "Change language" },
    { keys: "F", text: "Full screen" },
    { keys: "?", text: "This list" },
    { keys: "Esc", text: "Close this list" },
  ],
  runSteps: {},
  activity: {},
  diagram: {},
};

export interface PartsConfig {
  text?: Partial<PartsText>;
}

/** What `provideUiText({ parts })` fills. */
export const uiPartsConfigKey: InjectionKey<PartsConfig> = Symbol("uiPartsConfig");

/** Each text is read when used, so a reactive config changes the language of mounted parts. */
export function usePartsText(): PartsText {
  const config = inject(uiPartsConfigKey, {});
  return new Proxy(DEFAULT_PARTS_TEXT, {
    get: (defaults, key: keyof PartsText) => config.text?.[key] ?? defaults[key],
  });
}
