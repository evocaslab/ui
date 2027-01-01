import { normalizeHex } from "./colorField";

/** One icon an app offers: `value` is what is stored, `name` is in the app's language, `path` is an SVG path (24 grid). */
export interface IconOption {
  value: string;
  name: string;
  path: string;
}

/** The prefix of a stored emoji icon, `emoji:<one emoji>`; a preset keeps the value the app gave it (`static:<name>`). */
export const EMOJI_PREFIX = "emoji:";

/** The prefix of a stored own picture, `file:<id>`; the app uploads the file and resolves the id to a URL. */
export const FILE_PREFIX = "file:";

/** The id of a stored own picture, `undefined` for any other value. */
export function fileIdOf(icon: string): string | undefined {
  const id = icon.startsWith(FILE_PREFIX) ? icon.slice(FILE_PREFIX.length) : "";
  return id === "" ? undefined : id;
}

/** The emoji offered as tiles; any other one can be typed into the box under them. */
export const EMOJI_CHOICES: readonly string[] = [..."⭐🔥💡🎯🚀📌📁📄📚📝📅⏰💬📣🔔🔒🔑🔧🧰🧪💻📱🌐📊💰🛒🏠🏢🚚🌱🌳🌸🐝🐶🐱🍎☕🎨🎵🎮⚽🏆🎁🧩👤👥🤖🧠"];

const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[#*0-9]\uFE0F?\u20E3)/u;

/** Is `text` exactly one emoji (one grapheme, so a flag, a skin tone or a joined family counts as one)? */
export function isOneEmoji(text: string): boolean {
  return EMOJI.test(text) && [...new Intl.Segmenter().segment(text)].length === 1;
}

/** The emoji of a stored icon value, `undefined` for any other value. */
export function emojiOf(icon: string): string | undefined {
  const emoji = icon.startsWith(EMOJI_PREFIX) ? icon.slice(EMOJI_PREFIX.length) : "";
  return isOneEmoji(emoji) ? emoji : undefined;
}

/** The fields every named entity shares; `""` means empty, `color` is `#RRGGBB`. */
export interface EntityValues {
  name: string;
  description: string;
  icon: string;
  color: string;
  tags?: string[];
}

export type EntityField = keyof EntityValues;

/** Black or white, whichever reads better on `color` (at least 4.5:1 on any colour, in either theme). */
export function inkOn(color: string): "#000000" | "#FFFFFF" {
  const hex = normalizeHex(color) ?? "#FFFFFF";
  const [r, g, b] = [1, 3, 5].map((from) => {
    const channel = Number.parseInt(hex.slice(from, from + 2), 16) / 255;
    return channel <= 0.040_45 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#FFFFFF";
}
