import { test } from "node:test";
import { deepStrictEqual, strictEqual, throws } from "node:assert";
import { format } from "date-fns";
import { marketingComparisonPeriod, type MarketingComparisonMode } from "./marketingComparisonPeriod";

const dates = (from: Date, to: Date, mode?: MarketingComparisonMode) => {
  const result = marketingComparisonPeriod(from, to, mode);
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

test("20 a 29 de outubro compara com 10 a 19 no modo padrão", () => {
  deepStrictEqual(dates(new Date(2026, 9, 20), new Date(2026, 9, 29)), ["2026-10-10", "2026-10-19", false]);
});
test("mês anterior usa 20 a 29 de setembro", () => {
  deepStrictEqual(dates(new Date(2026, 9, 20), new Date(2026, 9, 29), "month"), ["2026-09-20", "2026-09-29", false]);
});
test("ano anterior usa 20 a 29 de outubro do ano passado", () => {
  deepStrictEqual(dates(new Date(2026, 9, 20), new Date(2026, 9, 29), "year"), ["2025-10-20", "2025-10-29", false]);
});
test("mês anterior limita ambas as datas ao último dia válido, sem transbordar", () => {
  deepStrictEqual(dates(new Date(2026, 2, 29), new Date(2026, 2, 31), "month"), ["2026-02-28", "2026-02-28", false]);
  deepStrictEqual(dates(new Date(2024, 2, 20), new Date(2024, 2, 31), "month"), ["2024-02-20", "2024-02-29", false]);
  deepStrictEqual(dates(new Date(2026, 4, 20), new Date(2026, 4, 31), "month"), ["2026-04-20", "2026-04-30", false]);
});
test("ano anterior ajusta 29 de fevereiro em ano não bissexto", () => {
  deepStrictEqual(dates(new Date(2024, 1, 29), new Date(2024, 1, 29), "year"), ["2023-02-28", "2023-02-28", true]);
});
test("comparações mensais atravessam ano e intervalos que cruzam meses", () => {
  deepStrictEqual(dates(new Date(2026, 0, 20), new Date(2026, 0, 29), "month"), ["2025-12-20", "2025-12-29", false]);
  deepStrictEqual(dates(new Date(2026, 9, 29), new Date(2026, 10, 3), "month"), ["2026-09-29", "2026-10-03", false]);
});
test("dia único nos novos modos não usa D-7 e normaliza horários", () => {
  deepStrictEqual(dates(new Date(2026, 9, 20, 15), new Date(2026, 9, 20, 23), "month"), ["2026-09-20", "2026-09-20", true]);
  deepStrictEqual(dates(new Date(2026, 9, 20, 15), new Date(2026, 9, 20, 23), "year"), ["2025-10-20", "2025-10-20", true]);
});