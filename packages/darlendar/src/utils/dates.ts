import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import "dayjs/locale/zh-cn";

dayjs.extend(isoWeek);

/** Fallback format used when the preference is empty or invalid */
export const DEFAULT_FORMAT = "${YYYY}/${MM}/${DD} · Day ${E}";

/**
 * Replaces the `E` token (ISO weekday, 1 = Monday ... 7 = Sunday) with a literal so dayjs prints it.
 * Text inside `[...]` is left untouched, matching dayjs's literal escaping.
 */
const expandIsoWeekdayToken = (date: dayjs.Dayjs, format: string): string => {
  let result = "";
  for (let i = 0; i < format.length; i++) {
    const char = format[i];
    if (char === "[") {
      const end = format.indexOf("]", i + 1);
      if (end === -1) {
        result += format.slice(i);
        break;
      }
      result += format.slice(i, end + 1);
      i = end;
    } else if (char === "E") {
      result += `[${date.isoWeekday()}]`;
    } else {
      result += char;
    }
  }
  return result;
};

/** Formats `${...}` expressions as dayjs format strings, keeping the surrounding text literal */
const formatWithTemplate = (date: dayjs.Dayjs, format: string): string => {
  let result = "";
  let i = 0;
  while (i < format.length) {
    const start = format.indexOf("${", i);
    if (start === -1) {
      result += format.slice(i);
      break;
    }
    result += format.slice(i, start);
    const end = format.indexOf("}", start + 2);
    if (end === -1) {
      result += format.slice(start);
      break;
    }
    const expression = format.slice(start + 2, end);
    result += date.format(expandIsoWeekdayToken(date, expression));
    i = end + 1;
  }
  return result;
};

const applyFormat = (date: dayjs.Dayjs, format: string): string =>
  format.includes("${")
    ? formatWithTemplate(date, format)
    : date.format(expandIsoWeekdayToken(date, format));

/**
 * Formats a date with a dayjs format string, extended with an `E` token for the ISO weekday number
 *
 * Supports `${...}` expressions (e.g. `${MM}/${DD} · Day ${E}`) whose content is a dayjs format string
 *
 * @param date - the date to format
 * @param format - dayjs format string, e.g. YYYY/MM/DD or ${MM}/${DD} · Day ${E}
 * @returns the formatted date, falling back to DEFAULT_FORMAT when dayjs rejects the input
 */
export const formatDay = (date: dayjs.Dayjs, format: string): string => {
  try {
    return applyFormat(date, format);
  } catch {
    return applyFormat(date, DEFAULT_FORMAT);
  }
};

/**
 * Returns the seven days (Monday to Sunday) of the week containing today
 *
 * @returns 7 dayjs objects, Monday first
 */
export const getCurrentWeekDays = (): dayjs.Dayjs[] => {
  const start = dayjs().startOf("isoWeek");
  return Array.from({ length: 7 }, (_, i) => start.add(i, "day"));
};

/**
 * Short weekday label in Chinese, e.g. 周一
 *
 * @param date - the date to label
 * @returns the Chinese weekday label
 */
export const weekdayLabel = (date: dayjs.Dayjs): string =>
  date.locale("zh-cn").format("ddd");

/**
 * Short weekday label in "Day N" format, Day 1 = Monday ... Day 7 = Sunday (Day 3 = Wednesday)
 *
 * @param date - the date to label
 * @returns the "Day N" weekday label
 */
export const dayNumberLabel = (date: dayjs.Dayjs): string =>
  `Day ${date.isoWeekday()}`;

/**
 * Relative label of a date compared to today
 *
 * @param date - the date to label
 * @returns "Today" / "Tomorrow" / "Yesterday" or "+N days" / "-N days"
 */
export const relativeLabel = (date: dayjs.Dayjs): string => {
  const diff = date.startOf("day").diff(dayjs().startOf("day"), "day");
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return diff > 0 ? `+${diff} days` : `${diff} days`;
};
