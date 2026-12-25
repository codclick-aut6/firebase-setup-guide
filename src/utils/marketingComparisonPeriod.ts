import { differenceInCalendarDays, startOfDay, subDays, subMonths, subYears } from "date-fns";

export type MarketingComparisonMode = "previous" | "month" | "year";

/** Uses local calendar days, matching the panel's date filters. */
export function marketingComparisonPeriod(from: Date, to: Date, mode: MarketingComparisonMode = "previous") {
  const days = differenceInCalendarDays(to, from) + 1;
  if (!Number.isFinite(days) || days < 1) throw new Error("Período inválido.");
  const singleDay = days === 1;
  if (mode === "month" || mode === "year") {
    const shift = mode === "month" ? subMonths : subYears;
    return { from: shift(startOfDay(from), 1), to: shift(startOfDay(to), 1), singleDay };
  }
  const end = subDays(startOfDay(from), singleDay ? 7 : 1);
  return { from: subDays(end, days - 1), to: end, singleDay };
}