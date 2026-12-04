"use client";

import { useEffect, useRef } from "react";
import { ShoppingBag } from "lucide-react";
import { useCart } from "@/components/cart/cart-provider";
import { iconButtonVariants } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";

export function HeaderBagButton() {
  const { cart, isDrawerOpen, openDrawer, registerTriggerRef } = useCart();
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    registerTriggerRef(buttonRef);
  }, [registerTriggerRef]);

  const count = cart.totalQuantity;
  const ariaLabel =
    count > 0
      ? `Shopping Bag (${count} ${count === 1 ? "item" : "items"})`
      : "Shopping Bag";

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={openDrawer}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      aria-expanded={isDrawerOpen}
      aria-controls="bag-drawer"
      className={cn(
        iconButtonVariants({ variant: "ghost", size: "md" }),
        "relative cursor-pointer"
      )}
    >
      <ShoppingBag className="h-[18px] w-[18px]" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          data-testid="header-bag-count"
          className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[10px] font-bold leading-none text-black"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}
