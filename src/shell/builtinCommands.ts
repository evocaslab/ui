import type { NavColor, NavGroup, NavItem } from "../nav/navDefinition";
import { fmt } from "../lists/listText";
import type { ShellText } from "./shellText";
import type { Command } from "./shortcuts";

export interface BuiltinCommandsOptions {
  /** The texts, from `useShellText()`. */
  text: ShellText;
  /** The shell's menu (groups or flat items); every entry and child becomes "Go to <label>". */
  nav?: readonly (NavGroup | NavItem)[] | undefined;
  /** Navigate to a menu entry (the app's router push). */
  go?: ((to: string, item: NavItem) => void) | undefined;
  /** One command per language; `set` switches it. */
  languages?: { options: readonly { code: string; label: string }[]; set: (code: string) => void } | undefined;
  /** One command per theme mode, e.g. system, light, dark; `set` switches it. */
  themes?: { options: readonly { id: string; label: string }[]; set: (id: string) => void } | undefined;
  openAbout?: (() => void) | undefined;
  openUserPanel?: (() => void) | undefined;
  reportProblem?: (() => void) | undefined;
}

interface Entry {
  item: NavItem;
  /** The colour of the entry's group, as the menu tints its icon. */
  color: NavColor | undefined;
}

function flatten(nav: readonly (NavGroup | NavItem)[], color?: NavColor): Entry[] {
  const entries: Entry[] = [];
  for (const entry of nav) {
    if ("items" in entry && "id" in entry && !("to" in entry)) {
      entries.push(...flatten(entry.items, entry.color));
    } else {
      const item = entry as NavItem;
      entries.push({ item, color });
      for (const child of item.items ?? []) entries.push({ item: child, color });
    }
  }
  return entries;
}

/**
 * The commands every app wants, as one list for `useCommands`: go to a page (from the shell's menu), switch language
 * and theme, open About and the user panel, report a problem. A group is left out when its callback is not given;
 * labels come from the shell text hook.
 */
export function builtinCommands(options: BuiltinCommandsOptions): Command[] {
  const { text } = options;
  const commands: Command[] = [];
  const { go } = options;
  if (go !== undefined) {
    for (const { item, color } of flatten(options.nav ?? [])) {
      commands.push({ id: `go:${item.id}`, label: fmt(text.paletteGoTo, { page: item.label }), group: text.paletteGroupGoTo, keywords: [item.label], icon: item.icon, color, run: () => go(item.to, item) });
    }
  }
  for (const language of options.languages?.options ?? []) {
    commands.push({
      id: `language:${language.code}`,
      label: fmt(text.paletteLanguage, { name: language.label }),
      group: text.paletteGroupPreferences,
      keywords: [language.code],
      run: () => options.languages?.set(language.code),
    });
  }
  for (const theme of options.themes?.options ?? []) {
    commands.push({ id: `theme:${theme.id}`, label: fmt(text.paletteTheme, { name: theme.label }), group: text.paletteGroupPreferences, run: () => options.themes?.set(theme.id) });
  }
  if (options.openUserPanel !== undefined) commands.push({ id: "user-panel", label: text.paletteUserPanel, group: text.paletteGroupHelp, run: options.openUserPanel });
  if (options.openAbout !== undefined) commands.push({ id: "about", label: text.userAbout, group: text.paletteGroupHelp, run: options.openAbout });
  if (options.reportProblem !== undefined) commands.push({ id: "report", label: text.userReport, group: text.paletteGroupHelp, keywords: ["bug", "feedback"], run: options.reportProblem });
  return commands;
}
