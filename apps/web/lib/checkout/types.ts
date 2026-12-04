export interface CheckoutBreakdown {
  subtotalPaise: number;
  discountPaise: number;
  shippingPaise: number;
  taxPaise: number;
  totalPaise: number;
  couponCode: string | null;
}

export interface CheckoutPreviewResponse {
  breakdown: CheckoutBreakdown;
  couponError?: string | null;
}

export interface CheckoutBeginResponse {
  orderId: string;
  orderNumber: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: "INR";
  razorpayKeyId?: string;
  breakdown?: Omit<CheckoutBreakdown, "couponCode">;
  error?: string;
}

export interface CheckoutVerifyResponse {
  status: "paid" | "verifying" | "failed";
  orderNumber?: string;
  message?: string;
  error?: string;
}

export interface CheckoutOrderStatusResponse {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string | null;
  totalPaise: number;
}

export interface RazorpaySuccessPayload {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: "INR";
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
    confirm_close?: boolean;
  };
  handler: (response: RazorpaySuccessPayload) => void;
}

export interface RazorpayInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (response: { error?: { description?: string } }) => void
  ) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
  }
}
