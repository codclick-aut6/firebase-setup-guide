/// <reference types="node" />
import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual, rejects } from "node:assert";
import { readCustomerLtv, readVisitsHeatmap } from "./marketingAggregateRpc";
import { aggregateCustomerLtv, filterCustomerLtv, type CustomerLtvOrder } from "./customerLtvAggregation";

const now = new Date("2026-11-13T12:00:00Z");
const customer = { phone: "11999991111", name: "Maria", email: "", source: "instagram", campaign: "primeira",
  acquiredAt: "2026-09-01T12:00:00Z", lastOrderAt: "2026-11-01T12:00:00Z", orders: 2, ltv: 100 };
const args = { p_start: "2026-11-01T03:00:00Z", p_end: "2026-12-01T02:59:59.999Z", p_timezone: "America/Sao_Paulo" };
describe("Administrative aggregate RPC contracts", () => {
  it("preserves all customers beyond the PostgREST row cap", async () => {
    const customers = Array.from({ length: 1101 }, (_, i) => ({ ...customer, phone: String(i) }));
    const result = await readCustomerLtv(async () => ({ data: { customers, unidentifiedOrders: 3 }, error: null }), now);
    strictEqual(result.customers.length, 1101);
    strictEqual(result.customers[1100].ltv, 100);
    strictEqual(result.unidentifiedOrders, 3);
  });
  it("matches the original lifetime calculation across campaigns and formatted phones", async () => {
    const order = (id: string, date: string, value: number): CustomerLtvOrder => ({ id, telefone_cliente: "+55 (11) 99999-1111", nome_cliente: "Maria", user_email: null,
      utm_source: "instagram", utm_campaign: id === "a" ? "primeira" : "outra", data_criacao: date, valor_total: value, status_atual: "delivered" });
    const expected = aggregateCustomerLtv([order("a", customer.acquiredAt, 40), order("b", customer.lastOrderAt, 60)], now);
    const actual = await readCustomerLtv(async () => ({ data: { customers: [customer], unidentifiedOrders: 0 }, error: null }), now);
    deepStrictEqual(actual, expected);
    strictEqual(filterCustomerLtv(actual.customers, { campaign: "primeira" })[0].ltv, 100);
    strictEqual(filterCustomerLtv(actual.customers, { campaign: "outra" }).length, 0);
  });
  it("passes the complete interval and browser timezone and keeps unique-session counts", async () => {
    const result = await readVisitsHeatmap(async input => {
      deepStrictEqual(input, args);
      return { data: [{ dayOfWeek: 1, hour: 19, value: 2 }], error: null };
    }, args);
    deepStrictEqual(result, [{ dayOfWeek: 1, hour: 19, value: 2 }]);
  });
  it("returns empty aggregates without fabricating customers or visits", async () => {
    deepStrictEqual(await readCustomerLtv(async () => ({ data: { customers: [], unidentifiedOrders: 0 }, error: null }), now), { customers: [], unidentifiedOrders: 0 });
    deepStrictEqual(await readVisitsHeatmap(async () => ({ data: [], error: null }), args), []);
  });
  it("surfaces permission failures instead of falling back to raw downloads", async () => {
    await rejects(readCustomerLtv(async () => ({ data: null, error: { message: "not allowed" } })), /not allowed/);
    await rejects(readVisitsHeatmap(async () => ({ data: null, error: { message: "not allowed" } }), args), /not allowed/);
  });
  it("rejects invalid aggregate responses", async () => {
    await rejects(readCustomerLtv(async () => ({ data: { customers: [ { ...customer, orders: 0 } ], unidentifiedOrders: 0 }, error: null })), /Cliente inválido/);
    await rejects(readVisitsHeatmap(async () => ({ data: [{ dayOfWeek: 7, hour: 24, value: -1 }], error: null }), args), /Horário inválido/);
  });
});