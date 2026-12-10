import { describe, it } from "node:test";
import { deepStrictEqual, strictEqual, rejects } from "node:assert";
import { readOrderAttribution, type AttributionDimension } from "./orderAttribution";

describe("Complete order attribution RPC", () => {
  it("keeps all 30 origins rather than a Top 10, and counts more than 1000 orders", async () => {
    const data = Array.from({ length: 30 }, (_, i) => ({ label: `origem-${i}`, orders: 50, revenue: 500 }));
    const rows = await readOrderAttribution(async () => ({ data, error: null }), "start", "end", "source");
    strictEqual(rows.length, 30);
    strictEqual(rows.reduce((sum, row) => sum + row.orders, 0), 1500);
    strictEqual(rows.reduce((sum, row) => sum + row.revenue, 0), 15000);
  });
  it("keeps more than 1000 grouped dimensions in the scalar response", async () => {
    const data = Array.from({ length: 1001 }, (_, i) => ({ label: `termo-${i}`, orders: 1, revenue: 10 }));
    const rows = await readOrderAttribution(async () => ({ data, error: null }), "start", "end", "term");
    strictEqual(rows.length, 1001);
    strictEqual(rows[1000]?.label, "termo-1000");
  });
  for (const dimension of ["source", "campaign", "medium", "content", "term"] as AttributionDimension[]) {
    it(`passes the exact period and ${dimension} dimension to the RPC`, async () => {
      const rows = await readOrderAttribution(async args => {
        deepStrictEqual(args, { p_start: "2026-12-01T03:00:00.000Z", p_end: "2026-12-08T02:59:59.999Z", p_dimension: dimension });
        return { data: [], error: null };
      }, "2026-12-01T03:00:00.000Z", "2026-12-08T02:59:59.999Z", dimension);
      deepStrictEqual(rows, []);
    });
  }
  it("preserves campaign classification and lifetime revenue rather than period revenue", async () => {
    const rows = await readOrderAttribution(async () => ({ data: [{ label: "promo", orders: 3, revenue: "300", newCustomers: 2, classifiedOrders: 3, newCustomerPercent: "66.6666666667", predominantProfile: "Aquisição / CAC", ltvRevenue: "800", avgLtv: "400" }], error: null }), "start", "end", "campaign");
    strictEqual(rows[0]?.ltvRevenue, 800);
    strictEqual(rows[0]?.avgLtv, 400);
    strictEqual(rows[0]?.newCustomers, 2);
    strictEqual(rows[0]?.classifiedOrders, 3);
  });
  it("does not turn an access denial into empty sales", async () => {
    await rejects(readOrderAttribution(async () => ({ data: null, error: { message: "not allowed" } }), "start", "end", "source"), /not allowed/);
  });
});