import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge Tailwind class names safely */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Format paise to INR display string.
 * Input: 29900 (paise) → Output: "₹299.00"
 *
 * NEVER use this for calculations — only for display.
 * All calculations must use paise (integer arithmetic).
 */
export function formatINR(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(paise / 100);
}

/**
 * Convert rupees to paise for user input processing.
 * Always round to avoid floating-point issues.
 */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Calculate GST amount from base price.
 * @param basePaise - Price before tax in paise
 * @param gstRateBps - GST rate in basis points (e.g., 1200 = 12%)
 * @returns GST amount in paise (integer)
 */
export function calculateGST(basePaise: number, gstRateBps: number): number {
  return Math.round((basePaise * gstRateBps) / 10000);
}

/**
 * Calculate discount amount from coupon.
 * Always rounds down to avoid giving more discount than intended.
 */
export function calculateDiscount(params: {
  subtotalPaise: number;
  discountType: "fixed_paise" | "percentage";
  discountValue: number; // Paise for fixed, basis points for percentage
  minimumOrderPaise: number;
}): number {
  if (params.subtotalPaise < params.minimumOrderPaise) return 0;

  if (params.discountType === "fixed_paise") {
    return Math.min(params.discountValue, params.subtotalPaise);
  }

  // Percentage: discountValue is in basis points (100 bps = 1%)
  return Math.floor((params.subtotalPaise * params.discountValue) / 10000);
}

/**
 * Generate a cryptographically random token for share links, idempotency keys.
 * Returns a URL-safe base64 string.
 */
export function generateToken(byteLength: number = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes)
    .toString("base64url")
    .replace(/[^a-zA-Z0-9]/g, "")
    .slice(0, byteLength);
}

/** Check if a string is a valid UUID */
export function isUUID(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

/**
 * Delay helper for exponential backoff.
 * @param attempt - Current attempt number (0-indexed)
 * @param baseMs - Base delay in milliseconds
 */
export function backoffDelay(attempt: number, baseMs: number = 1000): number {
  return Math.min(baseMs * Math.pow(2, attempt) + Math.random() * 100, 30000);
}
