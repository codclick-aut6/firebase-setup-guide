import { test } from "node:test";
import { strictEqual, deepStrictEqual, rejects } from "node:assert";
import { signupPeriod, readSignupsCount } from "./signupsCount";

test("cadastros usam os dias completos do período selecionado", () => {
  const from = new Date(2026, 11, 1, 12);
  const to = new Date(2026, 11, 10, 12);
  deepStrictEqual(signupPeriod(from, to), {
    p_start: new Date(2026, 11, 1, 0, 0, 0, 0).toISOString(),
    p_end: new Date(2026, 11, 10, 23, 59, 59, 999).toISOString(),
  });
});
test("um único dia e ausência de período não inventam intervalo", () => {
  const day = new Date(2026, 11, 10);
  deepStrictEqual(signupPeriod(day), signupPeriod(day, day));
  strictEqual(signupPeriod(), null);
});
test("resumo de cadastros retorna apenas um número, inclusive zero", async () => {
  strictEqual(await readSignupsCount(async () => ({ data: 2000, error: null })), 2000);
  strictEqual(await readSignupsCount(async () => ({ data: 0, error: null })), 0);
  await rejects(readSignupsCount(async () => ({ data: [{ name: "Cliente" }], error: null })));
});
test("falha de acesso não aparece como zero cadastros", async () => {
  await rejects(readSignupsCount(async () => ({ data: null, error: { message: "not allowed" } })), /not allowed/);
});