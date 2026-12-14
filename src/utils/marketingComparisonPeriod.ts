import { differenceInCalendarDays, startOfDay, subDays } from "date-fns";

/** Uses local calendar days, matching the panel's date filters. */
export function marketingComparisonPeriod(from: Date, to: Date) {
  const days = differenceInCalendarDays(to, from) + 1;
  if (!Number.isFinite(days) || days < 1) throw new Error("Período inválido.");
  const singleDay = days === 1;
  const end = subDays(startOfDay(from), singleDay ? 7 : 1);
  return { from: subDays(end, days - 1), to: end, singleDay };
}