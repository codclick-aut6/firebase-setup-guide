import { test } from "node:test";
import { deepStrictEqual, strictEqual, throws } from "node:assert";
import { format } from "date-fns";
import { marketingComparisonPeriod } from "./marketingComparisonPeriod";

const dates = (from: Date, to: Date) => {
  const result = marketingComparisonPeriod(from, to);
  return [format(result.from, "yyyy-MM-dd"), format(result.to, "yyyy-MM-dd"), result.singleDay];
};

test("sábado compara com sábado anterior, não com sexta-feira", () => {
  deepStrictEqual(dates(new Date(2026, 11, 12), new Date(2026, 11, 12)), ["2026-12-05", "2026-12-05", true]);
});
test("domingo e qualquer outro dia único usam D-7, independentemente da hora", () => {
  for (let day = 13; day < 20; day++) {
    const from = new Date(2026, 11, day, 15);
    const result = marketingComparisonPeriod(from, new Date(2026, 11, day, 23));
    strictEqual(result.from.getDate(), day - 7);
    strictEqual(result.from.getDay(), from.getDay());
    strictEqual(result.to.getTime(), result.from.getTime());
  }
});
test("D-7 atravessa meses e anos corretamente", () => {
  deepStrictEqual(dates(new Date(2027, 0, 2), new Date(2027, 0, 2)), ["2026-12-26", "2026-12-26", true]);
});
test("sete dias mantêm o bloco anterior de sete dias", () => {
  deepStrictEqual(dates(new Date(2026, 11, 7), new Date(2026, 11, 13)), ["2026-11-30", "2026-12-06", false]);
});
test("intervalos de dois dias e trinta dias preservam duração e não se sobrepõem", () => {
  deepStrictEqual(dates(new Date(2026, 11, 12), new Date(2026, 11, 13)), ["2026-12-10", "2026-12-11", false]);
  deepStrictEqual(dates(new Date(2026, 10, 14), new Date(2026, 11, 13)), ["2026-10-15", "2026-11-13", false]);
});
test("períodos inválidos não geram comparações", () => {
  throws(() => marketingComparisonPeriod(new Date(2026, 11, 13), new Date(2026, 11, 12)));
  throws(() => marketingComparisonPeriod(new Date(NaN), new Date()));
});