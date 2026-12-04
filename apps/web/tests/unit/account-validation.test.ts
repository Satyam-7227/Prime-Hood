import { describe, expect, it } from "vitest";
import {
  addressInputSchema,
  addressPatchSchema,
  isValidIndianPin,
  normalizeIndianPhone,
  profileUpdateSchema,
  wishlistDeleteSchema,
  wishlistPostSchema,
} from "@/lib/account/validation";

describe("Indian phone normalization", () => {
  it("normalizes valid 10-digit, 0-prefixed, 91-prefixed, and spaced numbers", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("09876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("91 98765-43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 (987) 654-3210")).toBe("+919876543210");
  });

  it("rejects numbers not starting with 6-9 or wrong length", () => {
    expect(normalizeIndianPhone("5876543210")).toBeNull();
    expect(normalizeIndianPhone("987654321")).toBeNull();
    expect(normalizeIndianPhone("987654321099")).toBeNull();
    expect(normalizeIndianPhone("abcdefghij")).toBeNull();
  });
});

describe("Indian PIN code validation", () => {
  it("accepts 6-digit codes starting 1-9", () => {
    expect(isValidIndianPin("560001")).toBe(true);
    expect(isValidIndianPin("110011")).toBe(true);
  });

  it("rejects leading zeros, short codes, or non-digits", () => {
    expect(isValidIndianPin("060001")).toBe(false);
    expect(isValidIndianPin("56001")).toBe(false);
    expect(isValidIndianPin("56000A")).toBe(false);
  });
});

describe("profileUpdateSchema", () => {
  it("accepts valid name and optional blank phone", () => {
    const res = profileUpdateSchema.safeParse({
      name: "  Aarav Sharma ",
      phone: "  ",
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.name).toBe("Aarav Sharma");
      expect(res.data.phone).toBeNull();
    }
  });

  it("normalizes valid mobile phone and rejects malformed phone", () => {
    const ok = profileUpdateSchema.safeParse({
      name: "Aarav Sharma",
      phone: "98765 43210",
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.phone).toBe("+919876543210");

    const bad = profileUpdateSchema.safeParse({
      name: "Aarav",
      phone: "12345",
    });
    expect(bad.success).toBe(false);
  });

  it("rejects single-character names", () => {
    const bad = profileUpdateSchema.safeParse({ name: "A", phone: null });
    expect(bad.success).toBe(false);
  });
});

describe("addressInputSchema & addressPatchSchema", () => {
  const validAddress = {
    recipient: "Diya Nair",
    phone: "9845012345",
    line1: "42 Indiranagar 100ft Rd",
    line2: "  ",
    city: "Bengaluru",
    state: "Karnataka",
    postal_code: "560038",
    country: "IN" as const,
    is_default: true,
  };

  it("validates and normalizes full Indian shipping address", () => {
    const res = addressInputSchema.safeParse(validAddress);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.phone).toBe("+919845012345");
      expect(res.data.line2).toBeNull();
      expect(res.data.country).toBe("IN");
    }
  });

  it("rejects invalid PIN codes on address creation", () => {
    const res = addressInputSchema.safeParse({
      ...validAddress,
      postal_code: "000123",
    });
    expect(res.success).toBe(false);
  });

  it("rejects empty PATCH payload and accepts partial update", () => {
    expect(addressPatchSchema.safeParse({}).success).toBe(false);
    expect(addressPatchSchema.safeParse({ is_default: true }).success).toBe(true);
  });
});

describe("wishlist schemas", () => {
  const uuid1 = "550e8400-e29b-41d4-a716-446655440000";

  it("validates wishlist POST toggle payload", () => {
    const res = wishlistPostSchema.safeParse({ productId: uuid1 });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.action).toBe("toggle");
      expect(res.data.variantId).toBeNull();
    }
  });

  it("requires id or productId on wishlist DELETE", () => {
    expect(wishlistDeleteSchema.safeParse({}).success).toBe(false);
    expect(wishlistDeleteSchema.safeParse({ id: uuid1 }).success).toBe(true);
  });
});
