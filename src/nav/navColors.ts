// Alone in its file: the palette's `Command` takes a colour without pulling the menu's definition into every entry.

/** The icon colours of `nav.css` (`--ui-nav-color-<name>`), each at least 3:1 on the menu's backgrounds. */
export const NAV_COLORS = ["blue", "green", "amber", "red", "violet", "teal", "pink"] as const;
export type NavColor = (typeof NAV_COLORS)[number];
