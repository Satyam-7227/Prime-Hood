"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MapPin,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  X,
} from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import type { CartPayload } from "@/lib/cart/types";
import type { SavedAddress } from "@/components/account/address-manager";
import {
  addressInputSchema,
  INDIAN_STATES,
  profileUpdateSchema,
} from "@/lib/account/validation";
import type {
  CheckoutBeginResponse,
  CheckoutBreakdown,
  CheckoutOrderStatusResponse,
  CheckoutPreviewResponse,
  CheckoutVerifyResponse,
  RazorpaySuccessPayload,
} from "@/lib/checkout/types";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatINR } from "@/lib/utils";

type CheckoutPaymentPhase =
  | "idle"
  | "initiating"
  | "payment_open"
  | "verifying"
  | "pending_confirmation"
  | "cancelled"
  | "failed"
  | "paid";

interface CheckoutClientProps {
  initialCart: CartPayload;
  isAuthenticated: boolean;
  initialProfile: {
    name: string | null;
    email: string;
    phone: string | null;
  } | null;
  initialAddresses: SavedAddress[];
  initialBreakdown: CheckoutBreakdown | null;
}

const EMPTY_ADDRESS_FORM = {
  recipient: "",
  phone: "",
  line1: "",
  line2: "",
  city: "",
  state: "Karnataka",
  postal_code: "",
  is_default: false,
};

export function CheckoutClient({
  initialCart,
  isAuthenticated,
  initialProfile,
  initialAddresses,
  initialBreakdown,
}: CheckoutClientProps) {
  const router = useRouter();
  const { hydrateCart } = useCart();

  const [cart] = useState<CartPayload>(initialCart);
  const [name, setName] = useState(initialProfile?.name ?? "");
  const [phone, setPhone] = useState(initialProfile?.phone ?? "");
  const [contactError, setContactError] = useState<string | null>(null);

  const [addresses, setAddresses] = useState<SavedAddress[]>(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState<string>(
    () =>
      initialAddresses.find((a) => a.is_default)?.id ??
      initialAddresses[0]?.id ??
      ""
  );
  const [addingAddress, setAddingAddress] = useState(
    initialAddresses.length === 0
  );
  const [addrForm, setAddrForm] = useState(EMPTY_ADDRESS_FORM);
  const [addrErrors, setAddrErrors] = useState<Record<string, string>>({});
  const [addrBusy, setAddrBusy] = useState(false);

  const [couponInput, setCouponInput] = useState("");
  const [breakdown, setBreakdown] = useState<CheckoutBreakdown | null>(
    initialBreakdown
  );
  const [couponMessage, setCouponMessage] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const [phase, setPhase] = useState<CheckoutPaymentPhase>("idle");
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);
  const [pendingOrderNumber, setPendingOrderNumber] = useState<string | null>(
    null
  );
  const [statusChecking, setStatusChecking] = useState(false);

  // Stable idempotency key prevents duplicate orders on accidental double-clicks or modal cancel
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `chk-${crypto.randomUUID()}`
      : `chk-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  function rotateIdempotencyKey() {
    setIdempotencyKey(
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? `chk-${crypto.randomUUID()}`
        : `chk-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
  }

  async function handleAddAddress(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAddrErrors({});

    const parsed = addressInputSchema.safeParse({
      ...addrForm,
      country: "IN",
      is_default: addresses.length === 0 ? true : addrForm.is_default,
    });

    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] ? String(issue.path[0]) : "_form";
        if (!next[key]) next[key] = issue.message;
      }
      setAddrErrors(next);
      return;
    }

    setAddrBusy(true);
    try {
      const res = await fetch("/api/account/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await res.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        address?: SavedAddress;
      };

      if (!res.ok || !data.address) {
        if (data.fieldErrors) setAddrErrors(data.fieldErrors);
        setAddrErrors((prev) => ({
          ...prev,
          _form: data.error ?? "Unable to save shipping address.",
        }));
        return;
      }

      const saved = data.address;
      setAddresses((prev) => [
        saved,
        ...prev.map((a) => (saved.is_default ? { ...a, is_default: false } : a)),
      ]);
      setSelectedAddressId(saved.id);
      setAddrForm(EMPTY_ADDRESS_FORM);
      setAddingAddress(false);
      rotateIdempotencyKey();
    } catch {
      setAddrErrors({ _form: "Network error while saving address." });
    } finally {
      setAddrBusy(false);
    }
  }

  async function handleApplyCoupon(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = couponInput.trim();
    if (!code) return;

    setCouponBusy(true);
    setCouponMessage(null);
    try {
      const res = await fetch("/api/checkout/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couponCode: code }),
      });
      const data = (await res.json()) as CheckoutPreviewResponse & {
        error?: string;
      };

      if (!res.ok || !data.breakdown) {
        setCouponMessage({
          type: "error",
          text: data.error ?? "Unable to apply coupon right now.",
        });
        return;
      }

      setBreakdown(data.breakdown);
      if (data.couponError) {
        setCouponMessage({ type: "error", text: data.couponError });
      } else if (data.breakdown.couponCode) {
        setCouponMessage({
          type: "success",
          text: `Code ${data.breakdown.couponCode} applied.`,
        });
        rotateIdempotencyKey();
      }
    } catch {
      setCouponMessage({
        type: "error",
        text: "Network error while checking coupon.",
      });
    } finally {
      setCouponBusy(false);
    }
  }

  async function handleClearCoupon() {
    setCouponBusy(true);
    setCouponInput("");
    setCouponMessage(null);
    try {
      const res = await fetch("/api/checkout/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as CheckoutPreviewResponse;
      if (res.ok && data.breakdown) {
        setBreakdown(data.breakdown);
        rotateIdempotencyKey();
      }
    } finally {
      setCouponBusy(false);
    }
  }

  async function verifyPaymentWithServer(
    payload: RazorpaySuccessPayload,
    orderId: string,
    fallbackOrderNumber: string
  ) {
    setPhase("verifying");
    setPaymentMessage("Confirming payment directly with Razorpay...");

    try {
      const verifyRes = await fetch("/api/checkout/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpayOrderId: payload.razorpay_order_id,
          razorpayPaymentId: payload.razorpay_payment_id,
          razorpaySignature: payload.razorpay_signature,
          orderId,
        }),
      });

      const verifyData = (await verifyRes.json().catch(() => ({}))) as CheckoutVerifyResponse;

      if (verifyRes.ok && verifyData.status === "paid") {
        setPhase("paid");
        setPaymentMessage("Payment verified. Redirecting to your order confirmation...");

        // Clear the customer's bag after confirmed payment so header badge resets
        const clearRes = await fetch("/api/cart/clear", { method: "POST" }).catch(
          () => null
        );
        if (clearRes?.ok) {
          const cleared = (await clearRes.json().catch(() => null)) as {
            cart?: CartPayload;
          } | null;
          if (cleared?.cart) hydrateCart(cleared.cart);
        }

        const confirmedOrderNumber =
          verifyData.orderNumber ?? fallbackOrderNumber;
        router.push(`/checkout/confirmation/${confirmedOrderNumber}`);
        router.refresh();
        return;
      }

      if (verifyRes.ok && verifyData.status === "verifying") {
        setPhase("pending_confirmation");
        setPendingOrderNumber(verifyData.orderNumber ?? fallbackOrderNumber);
        setPaymentMessage(
          verifyData.message ??
            "Payment is being verified. We will confirm your order shortly."
        );
        return;
      }

      setPhase("failed");
      setPaymentMessage(
        verifyData.message ??
          verifyData.error ??
          "Payment verification could not be completed. Please retry."
      );
      rotateIdempotencyKey();
    } catch {
      setPhase("pending_confirmation");
      setPendingOrderNumber(fallbackOrderNumber);
      setPaymentMessage(
        "Verification request timed out. Check your order status below before retrying payment."
      );
    }
  }

  async function handleCheckPendingStatus() {
    if (!pendingOrderNumber) return;
    setStatusChecking(true);
    try {
      const res = await fetch(
        `/api/checkout/status?orderNumber=${encodeURIComponent(pendingOrderNumber)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const data = (await res.json()) as CheckoutOrderStatusResponse;

      if (data.orderStatus === "paid" || data.paymentStatus === "captured") {
        setPhase("paid");
        await fetch("/api/cart/clear", { method: "POST" }).catch(() => null);
        router.push(`/checkout/confirmation/${data.orderNumber}`);
        router.refresh();
        return;
      }

      if (data.paymentStatus === "failed" || data.orderStatus === "cancelled") {
        setPhase("failed");
        setPaymentMessage("Your payment failed or was cancelled. You may try again.");
        setPendingOrderNumber(null);
        rotateIdempotencyKey();
      } else {
        setPaymentMessage(
          "Payment is still awaiting capture from Razorpay. Check again in a moment."
        );
      }
    } finally {
      setStatusChecking(false);
    }
  }

  async function handleBeginCheckout() {
    if (
      phase === "initiating" ||
      phase === "payment_open" ||
      phase === "verifying"
    ) {
      return;
    }

    setContactError(null);
    setPaymentMessage(null);

    const parsedProfile = profileUpdateSchema.safeParse({ name, phone });
    if (!parsedProfile.success) {
      const firstErr =
        parsedProfile.error.issues[0]?.message ??
        "Please enter a valid contact name and mobile number.";
      setContactError(firstErr);
      return;
    }

    if (!parsedProfile.data.phone) {
      setContactError("Enter a 10-digit Indian mobile number for courier delivery.");
      return;
    }

    if (!selectedAddressId) {
      setPaymentMessage("Please select or save a shipping address first.");
      setPhase("failed");
      return;
    }

    if (!cart.cartId) {
      setPaymentMessage("Shopping bag not initialized. Return to your bag.");
      setPhase("failed");
      return;
    }

    setPhase("initiating");

    // Keep customer contact profile synchronized before creating order snapshot
    if (
      parsedProfile.data.name !== (initialProfile?.name ?? "") ||
      parsedProfile.data.phone !== (initialProfile?.phone ?? null)
    ) {
      const profileRes = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: parsedProfile.data.name,
          phone: parsedProfile.data.phone,
        }),
      }).catch(() => null);

      if (!profileRes || !profileRes.ok) {
        setPhase("failed");
        setContactError("Could not save contact details before checkout.");
        return;
      }
    }

    try {
      const beginRes = await fetch("/api/checkout/begin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cartId: cart.cartId,
          addressId: selectedAddressId,
          couponCode: breakdown?.couponCode ?? undefined,
          idempotencyKey,
        }),
      });

      const beginData = (await beginRes.json().catch(() => ({}))) as CheckoutBeginResponse;

      if (!beginRes.ok) {
        setPhase("failed");
        setPaymentMessage(
          beginData.error ??
            (beginRes.status === 409
              ? "One or more pieces in your bag just went out of stock."
              : "Could not start checkout. Please try again.")
        );
        rotateIdempotencyKey();
        return;
      }

      if (beginData.breakdown) {
        setBreakdown({
          ...beginData.breakdown,
          couponCode: breakdown?.couponCode ?? null,
        });
      }

      if (!beginData.razorpayKeyId || typeof window === "undefined" || !window.Razorpay) {
        setPhase("failed");
        setPaymentMessage(
          "Payment gateway interface failed to load or Razorpay key is unavailable. Please refresh and retry."
        );
        return;
      }

      const selectedAddress = addresses.find((a) => a.id === selectedAddressId);
      setPhase("payment_open");
      setPaymentMessage("Complete your payment in the Razorpay Checkout window.");

      const razorpay = new window.Razorpay({
        key: beginData.razorpayKeyId,
        amount: beginData.amountPaise,
        currency: beginData.currency,
        name: "PRIME.HOOD",
        description: `Order #${beginData.orderNumber}`,
        order_id: beginData.razorpayOrderId,
        prefill: {
          name: parsedProfile.data.name,
          email: initialProfile?.email,
          contact: parsedProfile.data.phone ?? selectedAddress?.phone,
        },
        theme: { color: "#09090B" },
        modal: {
          confirm_close: true,
          ondismiss: () => {
            setPhase((curr) => (curr === "payment_open" ? "cancelled" : curr));
            setPaymentMessage(
              "Payment was cancelled before completion. Your items remain in your bag."
            );
          },
        },
        handler: (responsePayload) => {
          void verifyPaymentWithServer(
            responsePayload,
            beginData.orderId,
            beginData.orderNumber
          );
        },
      });

      razorpay.on("payment.failed", (failure) => {
        setPhase("failed");
        setPaymentMessage(
          failure.error?.description ??
            "Payment failed inside Razorpay. You can retry safely."
        );
        rotateIdempotencyKey();
      });

      razorpay.open();
    } catch {
      setPhase("failed");
      setPaymentMessage("Network error while initiating checkout. Please try again.");
      rotateIdempotencyKey();
    }
  }

  // Empty cart gate
  if (cart.items.length === 0) {
    return (
      <div className="bg-ph-black text-ph-text py-14 px-4">
        <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-zinc-800 bg-[#09090B] px-6 py-16 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-zinc-800 bg-[#121214] text-zinc-400">
            <ShoppingBag className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-sans text-2xl font-bold text-white">
            Your bag is{" "}
            <span className="font-serif italic font-normal text-zinc-300">
              empty.
            </span>
          </h1>
          <p className="mx-auto max-w-md text-sm text-zinc-400">
            Add heavyweight streetwear pieces to your bag before checking out.
          </p>
          <div className="pt-2">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 rounded-full bg-[#FAFAFA] px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#09090B] hover:bg-zinc-200 transition-colors"
            >
              <span>Browse Collections</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Invalid / unavailable cart gate
  if (!cart.checkoutReady) {
    return (
      <div className="bg-ph-black text-ph-text py-14 px-4">
        <div className="mx-auto max-w-2xl rounded-2xl border border-amber-900/70 bg-[#09090B] p-8 text-center space-y-4">
          <AlertTriangle className="mx-auto h-8 w-8 text-[#F59E0B]" aria-hidden="true" />
          <h1 className="font-sans text-2xl font-bold text-white">
            Action needed before checkout
          </h1>
          <p className="text-sm text-zinc-400">
            One or more items in your bag are out of stock, unavailable, or exceed current inventory. Please update your bag first.
          </p>
          <div className="pt-2">
            <Link
              href="/cart"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              Return to Your Bag
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Guest user gate: preserves ph_session cart and follows backend user_id requirement
  if (!isAuthenticated) {
    return (
      <div className="bg-ph-black text-ph-text">
        <div className="container-ph py-10 sm:py-14 space-y-8">
          <header className="border-b border-ph-border pb-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F59E0B]">
              PRIME.HOOD Checkout
            </p>
            <h1 className="mt-1.5 font-sans text-3xl font-bold tracking-tight text-white">
              Sign in to{" "}
              <span className="font-serif italic font-normal text-zinc-300">
                complete checkout.
              </span>
            </h1>
          </header>

          <div className="grid gap-8 lg:grid-cols-12 items-start">
            <section className="lg:col-span-7 rounded-2xl border border-zinc-800 bg-[#09090B] p-6 sm:p-8 space-y-5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <div className="space-y-2">
                  <h2 className="text-base font-semibold text-white">
                    Verified Account Required for Orders
                  </h2>
                  <p className="text-sm text-zinc-400 leading-relaxed">
                    Your {cart.totalQuantity}{" "}
                    {cart.totalQuantity === 1 ? "piece" : "pieces"} are saved safely in your guest bag. Sign in or create a verified PRIME.HOOD account so stock reservations, saved India addresses, and Razorpay verification stay protected — your guest bag merges automatically on sign-in.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/login?redirectTo=/checkout"
                  className={buttonVariants({ variant: "primary", size: "lg" })}
                >
                  Sign in &amp; Continue
                </Link>
                <Link
                  href="/register"
                  className={buttonVariants({ variant: "outline", size: "lg" })}
                >
                  Create Account
                </Link>
              </div>
            </section>

            <aside className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-400">
                Guest Bag Preview ({cart.totalQuantity})
              </h2>
              <ul className="divide-y divide-zinc-800/80">
                {cart.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate">
                        {item.productName}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Qty {item.quantity}
                        {item.size ? ` · Size ${item.size}` : ""}
                        {item.colour ? ` · ${item.colour}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold text-white">
                      {formatINR(item.lineTotalPaise)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex justify-between border-t border-zinc-800 pt-3 text-sm font-bold text-white">
                <span>Subtotal</span>
                <span>{formatINR(cart.subtotalPaise)}</span>
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  const payDisabled =
    phase === "initiating" ||
    phase === "payment_open" ||
    phase === "verifying" ||
    phase === "paid" ||
    !selectedAddressId ||
    addingAddress;

  const displayedSubtotal = breakdown?.subtotalPaise ?? cart.subtotalPaise;
  const displayedTax = breakdown?.taxPaise ?? 0;
  const displayedShipping = breakdown?.shippingPaise ?? 0;
  const displayedDiscount = breakdown?.discountPaise ?? 0;
  const displayedTotal =
    breakdown?.totalPaise ??
    Math.max(0, displayedSubtotal + displayedTax + displayedShipping - displayedDiscount);

  return (
    <div className="bg-ph-black text-ph-text">
      <div className="container-ph py-10 sm:py-14 space-y-8">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-ph-border pb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#F59E0B]">
              Secure Checkout
            </p>
            <h1 className="mt-1.5 font-sans text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Review &amp;{" "}
              <span className="font-serif italic font-normal text-zinc-300">
                Pay.
              </span>
            </h1>
          </div>

          <Link
            href="/cart"
            className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Bag</span>
          </Link>
        </header>

        {/* Payment Status Banners */}
        {phase === "pending_confirmation" && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-800/80 bg-amber-950/30 p-5 text-sm text-amber-100"
          >
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-white">
                  Payment Verification Pending
                </p>
                <p className="mt-0.5 text-xs text-amber-200/90">
                  {paymentMessage}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                isLoading={statusChecking}
                onClick={() => void handleCheckPendingStatus()}
              >
                Check Order Status
              </Button>
              {pendingOrderNumber && (
                <Link
                  href={`/checkout/confirmation/${pendingOrderNumber}`}
                  className={buttonVariants({ variant: "secondary", size: "sm" })}
                >
                  Open Status Page
                </Link>
              )}
            </div>
          </div>
        )}

        {(phase === "cancelled" || phase === "failed") && paymentMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-red-900/80 bg-red-950/40 px-4 py-3.5 text-sm text-red-200"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{paymentMessage}</span>
          </div>
        )}

        {(phase === "payment_open" || phase === "verifying" || phase === "paid") &&
          paymentMessage && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-2xl border border-emerald-900/80 bg-emerald-950/30 px-4 py-3.5 text-sm text-emerald-200"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>{paymentMessage}</span>
            </div>
          )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Contact & Address */}
          <div className="lg:col-span-7 space-y-6">
            {/* Contact Details */}
            <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-4">
              <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-white">
                1. Contact Details
              </h2>

              {contactError && (
                <p role="alert" className="text-xs text-red-400">
                  {contactError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2 space-y-1">
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs uppercase tracking-[0.12em] text-zinc-400"
                  >
                    Account Email
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={initialProfile?.email ?? ""}
                    disabled
                    readOnly
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5 text-sm text-zinc-400 cursor-not-allowed"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="checkout-name"
                    className="block text-xs uppercase tracking-[0.12em] text-zinc-300"
                  >
                    Full Name *
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Customer full name"
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#F59E0B] focus:outline-none"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="checkout-phone"
                    className="block text-xs uppercase tracking-[0.12em] text-zinc-300"
                  >
                    Mobile Number (India) *
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white focus:border-[#F59E0B] focus:outline-none"
                    required
                  />
                </div>
              </div>
            </section>

            {/* Shipping Address */}
            <section className="rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-white">
                  <MapPin className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
                  <span>2. Shipping Address (India)</span>
                </h2>

                {!addingAddress && (
                  <button
                    type="button"
                    onClick={() => setAddingAddress(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add New Address</span>
                  </button>
                )}
              </div>

              {addresses.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Saved shipping addresses">
                  {addresses.map((addr) => {
                    const selected = selectedAddressId === addr.id && !addingAddress;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => {
                          setSelectedAddressId(addr.id);
                          setAddingAddress(false);
                          rotateIdempotencyKey();
                        }}
                        className={`text-left rounded-xl border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-[#F59E0B] ${
                          selected
                            ? "border-[#F59E0B] bg-[#121214]"
                            : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-white">
                            {addr.recipient}
                          </span>
                          {addr.is_default && (
                            <Badge variant="limited" size="sm">
                              Default
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ""}
                          <br />
                          {addr.city}, {addr.state} — {addr.postal_code}
                        </p>
                        <p className="mt-1 text-[11px] text-zinc-500">{addr.phone}</p>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* New Address Form */}
              {addingAddress && (
                <form
                  onSubmit={handleAddAddress}
                  className="rounded-xl border border-zinc-800 bg-[#121214] p-4 space-y-4"
                  noValidate
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-200">
                      New Delivery Address
                    </p>
                    {addresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setAddingAddress(false)}
                        aria-label="Cancel new address"
                        className="rounded p-1 text-zinc-400 hover:text-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {addrErrors._form && (
                    <p role="alert" className="text-xs text-red-400">
                      {addrErrors._form}
                    </p>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="chk-recipient" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        Recipient Name *
                      </label>
                      <input
                        id="chk-recipient"
                        type="text"
                        value={addrForm.recipient}
                        onChange={(e) => setAddrForm((p) => ({ ...p, recipient: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                        required
                      />
                      {addrErrors.recipient && <p className="mt-1 text-xs text-red-400">{addrErrors.recipient}</p>}
                    </div>

                    <div>
                      <label htmlFor="chk-addr-phone" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        Delivery Phone *
                      </label>
                      <input
                        id="chk-addr-phone"
                        type="tel"
                        value={addrForm.phone}
                        onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="+91 98765 43210"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                        required
                      />
                      {addrErrors.phone && <p className="mt-1 text-xs text-red-400">{addrErrors.phone}</p>}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="chk-line1" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        Address Line 1 *
                      </label>
                      <input
                        id="chk-line1"
                        type="text"
                        value={addrForm.line1}
                        onChange={(e) => setAddrForm((p) => ({ ...p, line1: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                        required
                      />
                      {addrErrors.line1 && <p className="mt-1 text-xs text-red-400">{addrErrors.line1}</p>}
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="chk-line2" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        Apartment / Landmark (Optional)
                      </label>
                      <input
                        id="chk-line2"
                        type="text"
                        value={addrForm.line2}
                        onChange={(e) => setAddrForm((p) => ({ ...p, line2: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label htmlFor="chk-city" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        City *
                      </label>
                      <input
                        id="chk-city"
                        type="text"
                        value={addrForm.city}
                        onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                        required
                      />
                      {addrErrors.city && <p className="mt-1 text-xs text-red-400">{addrErrors.city}</p>}
                    </div>

                    <div>
                      <label htmlFor="chk-state" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        State / UT *
                      </label>
                      <select
                        id="chk-state"
                        value={addrForm.state}
                        onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                      >
                        {INDIAN_STATES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="chk-pin" className="block text-[11px] uppercase tracking-wider text-zinc-400 mb-1">
                        PIN Code *
                      </label>
                      <input
                        id="chk-pin"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={addrForm.postal_code}
                        onChange={(e) =>
                          setAddrForm((p) => ({
                            ...p,
                            postal_code: e.target.value.replace(/\D/g, "").slice(0, 6),
                          }))
                        }
                        placeholder="560001"
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm font-mono text-white"
                        required
                      />
                      {addrErrors.postal_code && <p className="mt-1 text-xs text-red-400">{addrErrors.postal_code}</p>}
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="submit" size="sm" isLoading={addrBusy}>
                      Save &amp; Use Address
                    </Button>
                  </div>
                </form>
              )}
            </section>
          </div>

          {/* Right Column: Server-Calculated Summary & Razorpay Action */}
          <aside className="lg:col-span-5 rounded-2xl border border-zinc-800 bg-[#09090B] p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="border-b border-zinc-800/80 pb-4 text-sm font-semibold uppercase tracking-[0.16em] text-white">
              Order Summary ({cart.totalQuantity})
            </h2>

            {/* Line Items */}
            <ul className="max-h-64 overflow-y-auto divide-y divide-zinc-800/80 pr-1">
              {cart.items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 py-3 first:pt-1">
                  <div className="h-14 w-12 shrink-0 overflow-hidden rounded-lg border border-zinc-800 bg-[#121214]">
                    {item.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-600">
                        PH
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white">
                      {item.productName}
                    </p>
                    <p className="text-xs text-zinc-400">
                      Qty {item.quantity}
                      {item.size ? ` · Size ${item.size}` : ""}
                      {item.colour ? ` · ${item.colour}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-white">
                    {formatINR(item.lineTotalPaise)}
                  </span>
                </li>
              ))}
            </ul>

            {/* Coupon Code */}
            <form onSubmit={handleApplyCoupon} className="space-y-2 border-t border-zinc-800/80 pt-4">
              <label
                htmlFor="checkout-coupon"
                className="flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-zinc-400"
              >
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Promo Code (Optional)</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="checkout-coupon"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code"
                  className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs font-mono uppercase text-white placeholder:text-zinc-600 focus:border-[#F59E0B] focus:outline-none"
                />
                <Button type="submit" size="sm" variant="secondary" isLoading={couponBusy}>
                  Apply
                </Button>
                {breakdown?.couponCode && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => void handleClearCoupon()}
                  >
                    Clear
                  </Button>
                )}
              </div>
              {couponMessage && (
                <p
                  role="status"
                  className={`text-xs ${
                    couponMessage.type === "error" ? "text-red-400" : "text-emerald-400"
                  }`}
                >
                  {couponMessage.text}
                </p>
              )}
            </form>

            {/* Authoritative Breakdown */}
            <dl className="space-y-2.5 border-t border-zinc-800/80 pt-4 text-sm">
              <div className="flex justify-between text-zinc-400">
                <dt>Subtotal</dt>
                <dd className="text-zinc-200">{formatINR(displayedSubtotal)}</dd>
              </div>
              <div className="flex justify-between text-zinc-400">
                <dt>GST</dt>
                <dd className="text-zinc-200">{formatINR(displayedTax)}</dd>
              </div>
              <div className="flex justify-between text-zinc-400">
                <dt>Shipping</dt>
                <dd className="text-zinc-200">{formatINR(displayedShipping)}</dd>
              </div>
              {displayedDiscount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <dt>
                    Discount
                    {breakdown?.couponCode ? ` (${breakdown.couponCode})` : ""}
                  </dt>
                  <dd>-{formatINR(displayedDiscount)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-zinc-800 pt-3 text-base font-bold text-white">
                <dt>Total Payable</dt>
                <dd>{formatINR(displayedTotal)}</dd>
              </div>
            </dl>

            <Button
              type="button"
              size="lg"
              className="w-full gap-2"
              isLoading={
                phase === "initiating" ||
                phase === "verifying" ||
                phase === "payment_open"
              }
              disabled={payDisabled}
              onClick={() => void handleBeginCheckout()}
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>
                {phase === "initiating"
                  ? "Reserving Stock..."
                  : phase === "payment_open"
                    ? "Awaiting Razorpay..."
                    : phase === "verifying"
                      ? "Verifying Payment..."
                      : `Pay ${formatINR(displayedTotal)} with Razorpay`}
              </span>
            </Button>

            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Stock is reserved atomically for 15 minutes when checkout starts. Payment is confirmed strictly by the PRIME.HOOD server &amp; Razorpay verification.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}
