"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CheckoutOrderStatusResponse } from "@/lib/checkout/types";

export function ConfirmationStatusPoller({
  orderNumber,
}: {
  orderNumber: string;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleRefreshStatus() {
    setChecking(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/checkout/status?orderNumber=${encodeURIComponent(orderNumber)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        setNotice("Unable to check status right now. Try refreshing in a moment.");
        return;
      }

      const data = (await res.json()) as CheckoutOrderStatusResponse;
      if (
        data.orderStatus === "paid" ||
        data.paymentStatus === "captured" ||
        data.paymentStatus === "failed" ||
        data.orderStatus === "cancelled"
      ) {
        router.refresh();
        return;
      }

      setNotice(
        "Still awaiting final confirmation from Razorpay. Check again in a few seconds."
      );
    } catch {
      setNotice("Network error while checking order status.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <Button
        type="button"
        variant="outline"
        size="sm"
        isLoading={checking}
        onClick={() => void handleRefreshStatus()}
        className="gap-2"
      >
        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Refresh Payment Status</span>
      </Button>
      {notice && (
        <p role="status" className="text-xs text-zinc-400">
          {notice}
        </p>
      )}
    </div>
  );
}
