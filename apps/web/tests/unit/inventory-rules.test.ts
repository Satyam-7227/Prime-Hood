import { describe, it, expect } from "vitest";
import { calculateGST, calculateDiscount } from "@/lib/utils/index";

/**
 * Inventory & pricing concurrency tests (unit level).
 * Full concurrency tests (many simultaneous buyers) run as k6 load tests.
 * See tests/load/inventory-concurrency.js
 */
describe("Inventory business rules", () => {
  describe("Available-to-sell calculation", () => {
    function ats(onHand: number, reserved: number, safetyStock: number): number {
      return Math.max(0, onHand - reserved - safetyStock);
    }

    it("returns correct ATS with no reservations", () => {
      expect(ats(100, 0, 10)).toBe(90);
    });

    it("returns correct ATS with active reservations", () => {
      expect(ats(100, 5, 10)).toBe(85);
    });

    it("returns 0 when reserved equals on_hand minus safety stock", () => {
      expect(ats(100, 90, 10)).toBe(0);
    });

    it("never returns negative ATS", () => {
      // This state should not occur due to DB constraint, but handle defensively
      expect(ats(10, 15, 5)).toBe(0);
    });

    it("safety stock is not sellable", () => {
      expect(ats(10, 0, 10)).toBe(0);
    });
  });

  describe("Coupon discount edge cases", () => {
    it("zero order total after full discount cannot go negative", () => {
      const discount = calculateDiscount({
        subtotalPaise: 10000,
        discountType: "fixed_paise",
        discountValue: 50000, // More than subtotal
        minimumOrderPaise: 0,
      });
      expect(discount).toBeLessThanOrEqual(10000);
      expect(discount).toBeGreaterThanOrEqual(0);
    });

    it("percentage discount rounds down (no extra paise given)", () => {
      // 10001 paise * 10% = 1000.1 → floors to 1000
      const discount = calculateDiscount({
        subtotalPaise: 10001,
        discountType: "percentage",
        discountValue: 1000, // 10%
        minimumOrderPaise: 0,
      });
      expect(discount).toBe(1000); // 1000.1 → floored to 1000
    });
  });

  describe("GST calculation correctness", () => {
    it("12% GST on ₹999 (99900 paise) = ₹119.88 → 11988 paise", () => {
      // 99900 * 1200 / 10000 = 11988
      expect(calculateGST(99900, 1200)).toBe(11988);
    });

    it("5% GST on ₹500 (50000 paise) = ₹25 (2500 paise)", () => {
      expect(calculateGST(50000, 500)).toBe(2500);
    });

    it("GST is always a whole number of paise", () => {
      const result = calculateGST(33333, 1200);
      expect(Number.isInteger(result)).toBe(true);
    });
  });
});
