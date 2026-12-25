import { describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { validateRelativeCoupon } from "./couponEligibilityService";
import { supabase } from "@/integrations/supabase/client";

describe("Relative coupon login requirement", () => {
  it("requires login for a 15-day purchase coupon", async () => {
    const result = await validateRelativeCoupon({ id: "00000000-0000-4000-8000-000000000001", validade_apos_ultima_compra_dias: 15 }, null);
    strictEqual(result.eligible, false);
    strictEqual(result.reason, "login_required");
  });
  it("does not restrict existing coupons without the new rule", async () => {
    const result = await validateRelativeCoupon({ validade_apos_ultima_compra_dias: null }, null);
    strictEqual(result.eligible, true);
  });
});

describe("15-day window in the actual database", () => {
  const cases = [
    { name: "valid for exactly 15 days", last: "2026-11-16T13:00:00Z", used: false, now: "2026-12-01T13:00:00Z", eligible: true, reason: "eligible" },
    { name: "expires after 15 days", last: "2026-11-16T13:00:00Z", used: false, now: "2026-12-01T13:00:01Z", eligible: false, reason: "expired" },
    { name: "a new purchase renews an unused coupon", last: "2026-11-30T13:00:00Z", used: false, now: "2026-12-01T13:00:00Z", eligible: true, reason: "eligible" },
    { name: "one redemption permanently prevents renewal", last: "2026-11-30T13:00:00Z", used: true, now: "2026-12-01T13:00:00Z", eligible: false, reason: "already_used" },
    { name: "requires a previous purchase", last: null, used: false, now: "2026-12-01T13:00:00Z", eligible: false, reason: "no_previous_purchase" },
  ];
  for (const testCase of cases) {
    it(testCase.name, async () => {
      const { data, error } = await supabase.rpc("coupon_purchase_window", {
        p_last_purchase: testCase.last as unknown as string,
        p_used: testCase.used, p_days: 15, p_now: testCase.now,
      });
      strictEqual(error, null);
      const result = data as { eligible: boolean; reason: string } | null;
      strictEqual(result?.eligible, testCase.eligible);
      strictEqual(result?.reason, testCase.reason);
    });
  }
});

describe("Minimum order value combines with purchase validity", () => {
  it("keeps a R$40 minimum before the 15% discount", async () => {
    const { data, error } = await (supabase as any).rpc("coupon_order_meets_minimum", {
      p_discounted_subtotal: 34, p_discount: 6, p_minimum: 40,
    });
    strictEqual(error, null);
    strictEqual(data, true);
  });
  it("blocks an order below the configured R$40 minimum", async () => {
    const { data, error } = await (supabase as any).rpc("coupon_order_meets_minimum", {
      p_discounted_subtotal: 33.15, p_discount: 5.85, p_minimum: 40,
    });
    strictEqual(error, null);
    strictEqual(data, false);
  });
});