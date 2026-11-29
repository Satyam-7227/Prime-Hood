import { describe, it, expect } from "vitest";
import {
  formatINR,
  rupeesToPaise,
  calculateGST,
  calculateDiscount,
} from "@/lib/utils/index";

describe("Money utilities", () => {
  describe("formatINR", () => {
    it("formats paise to INR display string", () => {
      expect(formatINR(29900)).toBe("₹299");
      expect(formatINR(100000)).toBe("₹1,000");
      expect(formatINR(0)).toBe("₹0");
    });
  });

  describe("rupeesToPaise", () => {
    it("converts rupees to paise correctly", () => {
      expect(rupeesToPaise(299)).toBe(29900);
      expect(rupeesToPaise(0.5)).toBe(50);
      expect(rupeesToPaise(1000)).toBe(100000);
    });

    it("rounds floating point correctly", () => {
      // 299.999 rupees = 29999.9 paise → rounds to 30000
      expect(rupeesToPaise(299.999)).toBe(30000);
    });
  });

  describe("calculateGST", () => {
    it("calculates 12% GST correctly (1200 bps)", () => {
      // ₹100 base = 10000 paise; 12% GST = 1200 paise
      expect(calculateGST(10000, 1200)).toBe(1200);
    });

    it("calculates 18% GST correctly (1800 bps)", () => {
      expect(calculateGST(10000, 1800)).toBe(1800);
    });

    it("rounds to integer paise", () => {
      // 10001 paise * 12% = 1200.12 → rounds to 1200
      expect(calculateGST(10001, 1200)).toBe(1200);
    });
  });

  describe("calculateDiscount", () => {
    it("applies fixed paise discount", () => {
      expect(
        calculateDiscount({
          subtotalPaise: 50000,
          discountType: "fixed_paise",
          discountValue: 10000,
          minimumOrderPaise: 0,
        })
      ).toBe(10000);
    });

    it("applies percentage discount (1000 bps = 10%)", () => {
      expect(
        calculateDiscount({
          subtotalPaise: 50000,
          discountType: "percentage",
          discountValue: 1000, // 10%
          minimumOrderPaise: 0,
        })
      ).toBe(5000);
    });

    it("does not apply discount below minimum order", () => {
      expect(
        calculateDiscount({
          subtotalPaise: 30000,
          discountType: "fixed_paise",
          discountValue: 10000,
          minimumOrderPaise: 50000,
        })
      ).toBe(0);
    });

    it("caps fixed discount at subtotal", () => {
      expect(
        calculateDiscount({
          subtotalPaise: 5000,
          discountType: "fixed_paise",
          discountValue: 10000, // More than subtotal
          minimumOrderPaise: 0,
        })
      ).toBe(5000); // Cannot discount more than subtotal
    });
  });
});
