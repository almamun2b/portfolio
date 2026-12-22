import {
  addDays,
  endOfMonth,
  format,
  isValid,
  parse,
  startOfMonth,
  subMonths,
} from "date-fns";

// Date controls speak the same text as the browser's own date inputs:
// "2026-03-09", "09:30" and "2026-03-09T09:30". A calendar day has no time
// zone this way, so a saved day never shifts for someone further east or west.

const DAY = "yyyy-MM-dd";

export interface DayRange {
  from: string;
  to: string;
}

/** Local midnight of an ISO day, or undefined for anything else. */
export function parseDay(value: string | undefined): Date | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = parse(value, DAY, new Date(2000, 0, 1));
  return isValid(date) ? date : undefined;
}

export const toDay = (date: Date): string => format(date, DAY);

/** ISO days compare as text, so no Date is needed. Both ends are included. */
export const isDayAllowed = (
  day: string,
  { min, max }: { min?: string | undefined; max?: string | undefined },
): boolean => (!min || day >= min) && (!max || day <= max);

/** "14:05" → 14 and 5; null when it isn't a time of day. */
export function parseTime(
  value: string,
): { hour: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

export const toTime = (hour: number, minute: number): string =>
  `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;

/** 12-hour clock to 24-hour: 12 AM is 0, 12 PM is 12. */
export const to24 = (hour12: number, pm: boolean): number =>
  (hour12 % 12) + (pm ? 12 : 0);

/** The part of `range` inside the limits; null when none of it is. */
export function clampRange(
  range: DayRange,
  { min, max }: { min?: string | undefined; max?: string | undefined },
): DayRange | null {
  const from = min && range.from < min ? min : range.from;
  const to = max && range.to > max ? max : range.to;
  return from <= to ? { from, to } : null;
}

/** Common ranges, ending today. */
export function rangePresets(
  today: Date,
): { label: string; range: DayRange }[] {
  const back = (days: number) => ({
    from: toDay(addDays(today, 1 - days)),
    to: toDay(today),
  });
  const lastMonth = subMonths(today, 1);
  return [
    { label: "Today", range: back(1) },
    { label: "Last 7 days", range: back(7) },
    { label: "Last 30 days", range: back(30) },
    {
      label: "This month",
      range: { from: toDay(startOfMonth(today)), to: toDay(today) },
    },
    {
      label: "Last month",
      range: {
        from: toDay(startOfMonth(lastMonth)),
        to: toDay(endOfMonth(lastMonth)),
      },
    },
  ];
}
