import { z } from "zod";

export const INDIAN_PIN_REGEX = /^[1-9][0-9]{5}$/;
export const INDIAN_MOBILE_DIGITS_REGEX = /^[6-9][0-9]{9}$/;
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

/**
 * Normalizes an Indian mobile number into canonical `+91XXXXXXXXXX` format.
 * Returns `null` if input does not contain a valid 10-digit Indian mobile number (`6-9XXXXXXXXX`).
 */
export function normalizeIndianPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-().]/g, "");
  let digits = cleaned;

  if (digits.startsWith("+91")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("91") && digits.length === 12) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0") && digits.length === 11) {
    digits = digits.slice(1);
  }

  if (!INDIAN_MOBILE_DIGITS_REGEX.test(digits)) {
    return null;
  }

  return `+91${digits}`;
}

export function isValidIndianPin(pin: string): boolean {
  return INDIAN_PIN_REGEX.test(pin.trim());
}

const requiredPhoneSchema = z
  .string()
  .trim()
  .min(10, "Enter a valid 10-digit Indian mobile number.")
  .transform((val, ctx) => {
    const normalized = normalizeIndianPhone(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number starting with 6–9.",
      });
      return z.NEVER;
    }
    return normalized;
  });

const optionalPhoneSchema = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (val === null || val === undefined) return null;
    const trimmed = val.trim();
    if (!trimmed) return null;
    const normalized = normalizeIndianPhone(trimmed);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Enter a valid 10-digit Indian mobile number starting with 6–9, or leave blank.",
      });
      return z.NEVER;
    }
    return normalized;
  });

export const profileUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(80, "Full name must be 80 characters or fewer."),
  phone: optionalPhoneSchema,
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const addressInputSchema = z.object({
  recipient: z
    .string()
    .trim()
    .min(2, "Recipient name must be at least 2 characters.")
    .max(80, "Recipient name must be 80 characters or fewer."),
  phone: requiredPhoneSchema,
  line1: z
    .string()
    .trim()
    .min(5, "Address line 1 must be at least 5 characters.")
    .max(160, "Address line 1 must be 160 characters or fewer."),
  line2: z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (!val) return null;
      const trimmed = val.trim();
      return trimmed.length > 0 ? trimmed : null;
    })
    .refine((val) => val === null || val.length <= 160, {
      message: "Address line 2 must be 160 characters or fewer.",
    }),
  city: z
    .string()
    .trim()
    .min(2, "City is required.")
    .max(80, "City must be 80 characters or fewer."),
  state: z
    .string()
    .trim()
    .min(2, "State / Union Territory is required.")
    .max(80, "State must be 80 characters or fewer."),
  postal_code: z
    .string()
    .trim()
    .regex(INDIAN_PIN_REGEX, "Enter a valid 6-digit Indian PIN code (e.g. 560001)."),
  country: z.literal("IN").default("IN"),
  is_default: z.boolean().default(false),
});

export type AddressInput = z.infer<typeof addressInputSchema>;

export const addressPatchSchema = z
  .object({
    recipient: addressInputSchema.shape.recipient.optional(),
    phone: requiredPhoneSchema.optional(),
    line1: addressInputSchema.shape.line1.optional(),
    line2: addressInputSchema.shape.line2.optional(),
    city: addressInputSchema.shape.city.optional(),
    state: addressInputSchema.shape.state.optional(),
    postal_code: addressInputSchema.shape.postal_code.optional(),
    is_default: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "Provide at least one field to update.",
  });

export type AddressPatchInput = z.infer<typeof addressPatchSchema>;

export const wishlistPostSchema = z.object({
  productId: z.string().regex(UUID_REGEX, "Invalid product ID."),
  variantId: z
    .union([z.string().regex(UUID_REGEX, "Invalid variant ID."), z.null()])
    .optional()
    .transform((v) => v ?? null),
  action: z.enum(["add", "toggle"]).optional().default("toggle"),
});

export const wishlistDeleteSchema = z
  .object({
    id: z.string().regex(UUID_REGEX, "Invalid wishlist item ID.").optional(),
    productId: z.string().regex(UUID_REGEX, "Invalid product ID.").optional(),
    variantId: z
      .union([z.string().regex(UUID_REGEX, "Invalid variant ID."), z.null(), z.undefined()])
      .optional(),
  })
  .refine((v) => Boolean(v.id || v.productId), {
    message: "Provide either wishlist item id or productId.",
  });

export function formatZodValidationErrors(error: z.ZodError): {
  error: string;
  fieldErrors: Record<string, string>;
} {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : "_form";
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  const firstMessage = error.issues[0]?.message ?? "Please check your inputs and try again.";
  return { error: firstMessage, fieldErrors };
}
