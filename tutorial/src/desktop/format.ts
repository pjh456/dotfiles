export interface FormatContext {
  values?: Record<string, string | number | undefined>;
  defaultValue?: string | number;
  date?: Date;
}

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const LONG_WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

export function formatDate(date: Date, pattern: string): string {
  return pattern.replace(/%([a-zA-Z%])/g, (match, code: string) => {
    switch (code) {
      case "%":
        return "%";
      case "H":
        return pad(date.getHours());
      case "I":
        return pad(date.getHours() % 12 || 12);
      case "M":
        return pad(date.getMinutes());
      case "S":
        return pad(date.getSeconds());
      case "m":
        return pad(date.getMonth() + 1);
      case "d":
        return pad(date.getDate());
      case "e":
        return pad(date.getDate(), 2).replace(/^0/, " ");
      case "a":
        return SHORT_WEEKDAYS[date.getDay()] ?? "";
      case "A":
        return LONG_WEEKDAYS[date.getDay()] ?? "";
      case "b":
        return SHORT_MONTHS[date.getMonth()] ?? "";
      case "B":
        return LONG_MONTHS[date.getMonth()] ?? "";
      case "Y":
        return String(date.getFullYear());
      case "y":
        return pad(date.getFullYear() % 100);
      case "p":
        return date.getHours() < 12 ? "AM" : "PM";
      default:
        return match;
    }
  });
}

/**
 * Waybar-style format string expansion.
 *
 * - `{name}` reads `values.name`
 * - `{}` reads `defaultValue`
 * - `{:%H:%M}` formats `context.date` with strftime-like tokens
 */
export function formatTemplate(
  template: string,
  context: FormatContext = {},
): string {
  return template.replace(/\{([^{}]*)\}/g, (_match, token: string) => {
    if (token === "") {
      return context.defaultValue === undefined
        ? ""
        : String(context.defaultValue);
    }
    if (token.startsWith(":")) {
      return context.date ? formatDate(context.date, token.slice(1)) : "";
    }
    const value = context.values?.[token];
    return value === undefined ? "" : String(value);
  });
}

export type FormatIcons = string | string[] | Record<string, unknown>;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function pickFromList(icons: string[], value: number): string | undefined {
  if (icons.length === 0) return undefined;
  const clamped = Math.max(0, Math.min(100, value));
  const index = Math.min(
    icons.length - 1,
    Math.floor((clamped / 100) * icons.length),
  );
  return icons[index];
}

/**
 * Resolve a Waybar `format-icons` definition.
 *
 * Arrays pick a range based on the 0..100 value; objects look up an explicit
 * state key first and otherwise fall back to their `default` entry.
 */
export function resolveIcon(
  icons: unknown,
  value = 0,
  key?: string,
): string | undefined {
  if (typeof icons === "string") return icons;
  if (isStringArray(icons)) return pickFromList(icons, value);
  if (typeof icons !== "object" || icons === null) return undefined;
  const record = icons as Record<string, unknown>;
  if (key && key in record) {
    const candidate = record[key];
    if (typeof candidate === "string") return candidate;
    if (isStringArray(candidate)) return pickFromList(candidate, value);
  }
  if ("default" in record) {
    return resolveIcon(record.default, value);
  }
  return undefined;
}
