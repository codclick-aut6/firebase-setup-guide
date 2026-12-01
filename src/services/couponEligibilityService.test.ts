import { describe, it } from "node:test";
import { strictEqual } from "node:assert";
import { validateRelativeCoupon } from "./couponEligibilityService";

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