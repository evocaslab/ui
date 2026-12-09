// The worst-case fixture: the same shapes as `sample.ts`, filled from the catalogue in docs/worst-case-data.md. Every
// value is plausible or a real limit (a long but real name, a one-letter name, non-Latin and emoji text, the longest
// e-mail a mail server takes), never random filler. The lists are built by cycling the catalogue, so a run is stable.
import type { DemoData, DemoOrder, DemoPerson, DemoPlace, DemoStat, DemoTask, DemoTicket } from "./types";

/** Names: long real ones, a one-letter one, Cyrillic with an apostrophe, CJK, Arabic, an emoji, a missing one (""). */
export const NAMES = [
  "Hubert Blaine Wolfeschlegelsteinhausenbergerdorff",
  "Олександра-Вікторія Костянтинопольська-Новомиргородська",
  "O",
  "Мар'яна О'Коннор",
  "李小龍",
  "محمد بن عبد الله",
  "Марія 🌻 Шевченко",
  "",
] as const;

/** Identifiers: a long ticket key, a UUID, an IBAN (34 characters, no spaces), a one-character key. */
export const IDENTIFIERS = [
  "INC-2026-000001-UA-KYIV-REGIONAL",
  "3f2b8c1e-9a4d-4e7b-b5c6-0d1e2f3a4b5c",
  "UA213223130000026007233566001",
  "7",
] as const;

/** Labels in Ukrainian and English, the long words a translation brings. */
export const LABELS = {
  uk: [
    "Департамент міжнародного співробітництва та європейської інтеграції",
    "Найвідповідальніший",
    "Невідкладне повідомлення про перевищення ліміту",
  ],
  en: [
    "Department of International Cooperation and European Integration",
    "Telecommunications",
    "Urgent notice: the monthly quota has been exceeded",
  ],
} as const;

/** Titles: long sentences in both languages, an unbroken token (a URL), emoji, one letter. */
export const TITLES = [
  "Експорт звіту за квартал не завершується, якщо вибрано понад двадцять фільтрів одночасно",
  "Export of the quarterly report never finishes when more than twenty filters are selected at once",
  "https://reports.example.com/exports/2026/quarterly/UA213223130000026007233566001/download?format=xlsx",
  "Не працює вхід 🔒🙈",
  "Ж",
  "超过二十个筛选条件时季度报告导出失败",
] as const;

/** Counts for plural forms: uk takes one (1, 21), few (2), many (0, 5); en one (1) and other. */
export const COUNTS = [0, 1, 2, 5, 21] as const;

/** Numbers: the largest total a field takes, a cent below zero, zero. */
export const NUMBERS = [9_999_999_999.99, -0.01, 0] as const;

/** Days: a leap day, the last day of a year, the epoch, a far future one. */
export const DAYS = ["2024-02-29", "2026-12-31", "1970-01-01", "2099-12-31"] as const;

/** An address at the real limits: a 64-character local part, a long domain. */
export const LONG_EMAIL = "oleksandra-viktoriia.kostiantynopolska-novomyrhorodska.office@regional-state-administration-office.example.com";

/** An image that fails to load: a file that is not there (same origin, so a strict CSP allows the request). */
export const BROKEN_IMAGE = "./missing-avatar.png";

const pick = <T>(values: readonly T[], index: number): T => {
  const value = values[index % values.length];
  if (value === undefined) throw new Error("empty catalogue list");
  return value;
};

const TICKET_STATUSES = ["open", "waiting", "closed"] as const;
const TEAMS = [...LABELS.uk, ...LABELS.en];

const tickets: DemoTicket[] = Array.from({ length: 1000 }, (_, index) => ({
  id: index < IDENTIFIERS.length ? pick(IDENTIFIERS, index) : `INC-2026-${String(index + 1).padStart(6, "0")}`,
  title: pick(TITLES, index),
  owner: pick(NAMES, index),
  status: pick(TICKET_STATUSES, index),
  team: pick(TEAMS, index),
  opened: pick(DAYS, index),
}));

const TASK_STATUSES = ["open", "doing", "done"] as const;
const tasks: DemoTask[] = Array.from({ length: 21 }, (_, index) => ({
  id: String(index + 1),
  title: pick(TITLES, index),
  status: pick(TASK_STATUSES, index),
}));

const PLACE_NAMES = [
  "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
  "Новоолександрівка",
  "Ворожба",
  "Ü",
  "Bad Münstereifel",
  "Кам'янець-Подільський",
  "Biłgoraj",
] as const;
const COUNTRIES = ["United Kingdom of Great Britain and Northern Ireland", "Україна", "Deutschland", "Polska"] as const;
const places: DemoPlace[] = Array.from({ length: 21 }, (_, index) => ({
  id: `place-${String(index + 1)}`,
  name: pick(PLACE_NAMES, index),
  country: pick(COUNTRIES, index),
}));

const people: DemoPerson[] = NAMES.slice(0, 5).map((name, index) => ({
  id: String(index + 1),
  name,
  role: pick([...LABELS.uk, ...LABELS.en], index),
  age: pick([18, 120, 0, 42, 99], index),
}));

const orders: DemoOrder[] = [
  { id: pick(IDENTIFIERS, 0), customer: pick(NAMES, 1), city: pick(PLACE_NAMES, 0), status: "packed", paid: false, total: pick(NUMBERS, 0) },
  { id: pick(IDENTIFIERS, 3), customer: pick(NAMES, 2), city: pick(PLACE_NAMES, 3), status: "new", paid: true, total: pick(NUMBERS, 1) },
];

const stats: DemoStat[] = COUNTS.map((count, index) => ({
  key: `s${String(index)}`,
  label: pick([...LABELS.uk, ...LABELS.en], index),
  count: index === COUNTS.length - 1 ? 1_234_567_890 : count,
}));

export const worst: DemoData = {
  tickets,
  tasks,
  places,
  people,
  orders,
  stats,
  account: { name: pick(NAMES, 1), email: LONG_EMAIL, avatarUrl: BROKEN_IMAGE },
};
