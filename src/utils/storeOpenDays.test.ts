import { test } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { formatStoreHours, getStoreOpenDaysSummary } from "./storeOpenDays";

const day = (open = "18:00", close = "23:00", closed = false) => ({ open, close, closed });
const week = {
  "0": day("18:00", "23:00", true),
  "1": day(),
  "2": day(),
  "3": day(),
  "4": day(),
  "5": day(),
  "6": day(),
};

test("conta somente os dias previstos como abertos no período", () => {
  deepStrictEqual(
    getStoreOpenDaysSummary(week, new Date(2026, 11, 21, 12), new Date(2026, 11, 27, 12)),
    { totalDays: 7, openDays: 6, totalMinutes: 1800 },
  );
});

test("calcula funcionamento que termina no dia seguinte sem contar dois dias", () => {
  const schedule = { "5": day("18:00", "02:00") };
  deepStrictEqual(
    getStoreOpenDaysSummary(schedule, new Date(2026, 11, 25), new Date(2026, 11, 26)),
    { totalDays: 2, openDays: 1, totalMinutes: 480 },
  );
});

test("trata abertura e fechamento iguais como funcionamento de 24 horas", () => {
  const schedule = { "3": day("00:00", "00:00") };
  deepStrictEqual(
    getStoreOpenDaysSummary(schedule, new Date(2026, 11, 23), new Date(2026, 11, 23)),
    { totalDays: 1, openDays: 1, totalMinutes: 1440 },
  );
});

test("aceita 24:00 como fechamento e formata horas e minutos", () => {
  const schedule = { "4": day("18:00", "24:00") };
  const summary = getStoreOpenDaysSummary(schedule, new Date(2026, 11, 24));
  strictEqual(summary?.totalMinutes, 360);
  strictEqual(formatStoreHours(1918), "31h58");
  strictEqual(formatStoreHours(360), "6h");
});

test("não calcula período ausente, inválido ou invertido", () => {
  strictEqual(getStoreOpenDaysSummary(week), null);
  strictEqual(getStoreOpenDaysSummary(week, new Date(NaN)), null);
  strictEqual(
    getStoreOpenDaysSummary(week, new Date(2026, 11, 27), new Date(2026, 11, 21)),
    null,
  );
});
