import dayjs from "dayjs";

/** Formats a timezone-less UTC timestamp ("YYYY-MM-DD HH:mm:ss") in local time. */
export function formatUtcTimestamp(
  value: string,
  pattern = "MMM D, YYYY HH:mm",
): string {
  return dayjs(`${value.replace(" ", "T")}Z`).format(pattern);
}
