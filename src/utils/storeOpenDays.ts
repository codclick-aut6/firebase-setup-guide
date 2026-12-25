import { addDays, differenceInCalendarDays, isValid, startOfDay } from "date-fns";

export type StoreDayHours = { open: string; close: string; closed: boolean };
export type StoreWeekSchedule = Record<string, StoreDayHours>;

export interface StoreOpenDaysSummary {
  totalDays: number;
  openDays: number;
  totalMinutes: number;
}

const MINUTES_PER_DAY = 24 * 60;

const parseTime = (value: unknown, allowEndOfDay = false): number | null => {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59 || hours > (allowEndOfDay ? 24 : 23)) return null;
  if (hours === 24 && minutes !== 0) return null;
  return hours * 60 + minutes;
};

/** Returns the scheduled duration, including overnight and 24-hour opening. */
export const getScheduledDayMinutes = (day: StoreDayHours | undefined): number => {
  if (!day || day.closed) return 0;
  const open = parseTime(day.open);
  const close = parseTime(day.close, true);
  if (open === null || close === null) return 0;
  if (close > open) return close - open;
  // Equal opening and closing times mean a full day, as in useStoreOpen.
  return MINUTES_PER_DAY - open + close;
};

/** Counts local calendar days whose weekly schedule is not marked as closed. */
export const getStoreOpenDaysSummary = (
  schedule: StoreWeekSchedule | null | undefined,
  from?: Date,
  to?: Date,
): StoreOpenDaysSummary | null => {
  const end = to ?? from;
  if (!from || !end || !isValid(from) || !isValid(end)) return null;
  const start = startOfDay(from);
  const finish = startOfDay(end);
  const totalDays = differenceInCalendarDays(finish, start) + 1;
  if (totalDays < 1) return null;

  let openDays = 0;
  let totalMinutes = 0;
  for (let index = 0; index < totalDays; index += 1) {
    const date = addDays(start, index);
    const day = schedule?.[String(date.getDay())];
    if (!day || day.closed) continue;
    openDays += 1;
    totalMinutes += getScheduledDayMinutes(day);
  }
  return { totalDays, openDays, totalMinutes };
};

export const formatStoreHours = (minutes: number): string => {
  const rounded = Math.max(0, Math.round(minutes));
  const hours = Math.floor(rounded / 60);
  const remainder = rounded % 60;
  return remainder ? `${hours}h${String(remainder).padStart(2, "0")}` : `${hours}h`;
};
