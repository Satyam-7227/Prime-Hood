import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

interface PolicyContent {
  title: string;
  updatedAt: string;
  sections: Array<{ heading: string; body: string }>;
}

const POLICIES: Record<string, PolicyContent> = {
  privacy: {
    title: "Privacy Policy",
    updatedAt: "November 2026",
    sections: [
      {
        heading: "1. Data We Collect",
        body: "PRIME.HOOD collects only the information needed to fulfil orders, verify accounts, and power SCAN YOUR STORY (account profile, delivery addresses, order metadata, and stories you choose to store).",
      },
      {
        heading: "2. SCAN YOUR STORY Privacy",
        body: "Customer stories and uploaded media are strictly private by default. They are never visible publicly unless you explicitly generate a share link or set visibility to public, and you can revoke sharing or delete media at any time.",
      },
      {
        heading: "3. Payment Security",
        body: "Payments are processed via Razorpay. PRIME.HOOD never collects or stores card numbers, CVVs, or UPI PINs.",
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    updatedAt: "November 2026",
    sections: [
      {
        heading: "1. Orders & Pricing",
        body: "All prices are listed in Indian Rupees (INR) inclusive of applicable GST unless stated otherwise. Order totals and inventory availability are validated on our server at checkout.",
      },
      {
        heading: "2. Authentic Ownership",
        body: "SCAN YOUR STORY digital memories belong to the verified item owner. Misuse, unauthorized redistribution, or unlawful uploads may be moderated and removed.",
      },
    ],
  },
  shipping: {
    title: "Shipping Policy",
    updatedAt: "November 2026",
    sections: [
      {
        heading: "1. Dispatch & Delivery across India",
        body: "Confirmed orders are dispatched across India via our logistics partners (Shiprocket). Applicable shipping charges and delivery timelines are displayed at checkout before payment.",
      },
      {
        heading: "2. Tracking",
        body: "Once dispatched, your tracking number (AWB) and live shipment updates are available in your account order details.",
      },
    ],
  },
  returns: {
    title: "Returns & Refunds Policy",
    updatedAt: "November 2026",
    sections: [
      {
        heading: "1. Return Window",
        body: "Unworn, unwashed garments with original tags may be requested for return or size exchange within 7 days of delivery.",
      },
      {
        heading: "2. Refunds",
        body: "Approved refunds are processed back to your original payment method via Razorpay within 5–7 business days after inspection.",
      },
    ],
  },
  cancellation: {
    title: "Cancellation Policy",
    updatedAt: "November 2026",
    sections: [
      {
        heading: "Before Dispatch",
        body: "Orders may be cancelled before shipment booking from your order details page or by contacting support.",
      },
    ],
  },
  "size-guide": {
    title: "Size & Fit Guide",
    updatedAt: "November 2026",
    sections: [
      {
        heading: "Oversized Streetwear Fit",
        body: "PRIME.HOOD tees and hoodies are tailored with a relaxed, boxy oversized silhouette. Order your usual size for an oversized drape, or size down once for a closer classic fit.",
      },
      {
        heading: "Garment Care",
        body: "Machine wash cold inside-out on a gentle cycle. Do not iron directly over DTF artwork prints.",
      },
    ],
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) return { title: "Policy Not Found" };
  return { title: policy.title };
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = POLICIES[slug];
  if (!policy) notFound();

  return (
    <div className="bg-ph-black text-ph-text px-4 py-12">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-2">
          <Link href="/" className="text-xs text-zinc-500 hover:text-white">
            ← Back to PRIME.HOOD
          </Link>
          <h1 className="text-3xl font-black tracking-tight">{policy.title}</h1>
          <p className="text-xs text-zinc-500">Last updated: {policy.updatedAt}</p>
        </div>

        <div className="space-y-6 border-t border-zinc-800 pt-6">
          {policy.sections.map((section) => (
            <section key={section.heading} className="space-y-2">
              <h2 className="text-base font-semibold text-white">{section.heading}</h2>
              <p className="text-sm text-zinc-400 leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
