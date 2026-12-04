"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { EMPTY_CART_PAYLOAD, type CartPayload } from "@/lib/cart/types";

export interface CartMutationResult {
  ok: boolean;
  error?: string;
}

export interface CartContextValue {
  cart: CartPayload;
  isLoading: boolean;
  mutatingItemId: string | null;
  actionError: string | null;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  hydrateCart: (nextCart: CartPayload) => void;
  refreshCart: () => Promise<void>;
  updateItemQuantity: (
    itemId: string,
    quantity: number
  ) => Promise<CartMutationResult>;
  removeItem: (itemId: string) => Promise<CartMutationResult>;
  clearError: () => void;
  registerTriggerRef: (ref: RefObject<HTMLButtonElement | null>) => void;
  restoreFocusToTrigger: () => void;
}

const DEFAULT_CART_CONTEXT: CartContextValue = {
  cart: EMPTY_CART_PAYLOAD,
  isLoading: false,
  mutatingItemId: null,
  actionError: null,
  isDrawerOpen: false,
  openDrawer: () => {},
  closeDrawer: () => {},
  toggleDrawer: () => {},
  hydrateCart: () => {},
  refreshCart: async () => {},
  updateItemQuantity: async () => ({ ok: false, error: "Cart unavailable" }),
  removeItem: async () => ({ ok: false, error: "Cart unavailable" }),
  clearError: () => {},
  registerTriggerRef: () => {},
  restoreFocusToTrigger: () => {},
};

const CartContext = createContext<CartContextValue>(DEFAULT_CART_CONTEXT);

export function CartProvider({
  children,
  initialCart,
  disableInitialFetch = false,
}: {
  children: ReactNode;
  initialCart?: CartPayload;
  disableInitialFetch?: boolean;
}) {
  const [cart, setCart] = useState<CartPayload>(initialCart ?? EMPTY_CART_PAYLOAD);
  const [isLoading, setIsLoading] = useState(!initialCart && !disableInitialFetch);
  const [mutatingItemId, setMutatingItemId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const triggerRefHolder = useRef<RefObject<HTMLButtonElement | null> | null>(null);

  const registerTriggerRef = useCallback(
    (ref: RefObject<HTMLButtonElement | null>) => {
      triggerRefHolder.current = ref;
    },
    []
  );

  const restoreFocusToTrigger = useCallback(() => {
    triggerRefHolder.current?.current?.focus();
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { cart?: CartPayload };
      if (data.cart) {
        setCart(data.cart);
      }
    } catch {
      // Non-fatal background refresh failure; keep existing state honest.
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (disableInitialFetch) return;
    let active = true;

    const loadCart = () => {
      fetch("/api/cart", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok || !active) return;
          const data = (await res.json()) as { cart?: CartPayload };
          if (data.cart && active) {
            setCart(data.cart);
          }
        })
        .catch(() => {
          // Non-fatal background refresh failure; keep existing state honest.
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    };

    loadCart();

    const handleSync = () => {
      loadCart();
    };
    window.addEventListener("ph:cart-sync", handleSync);

    let unsubscribeAuth: (() => void) | null = null;
    try {
      const supabase = createClient();
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
          loadCart();
        }
      });
      unsubscribeAuth = () => subscription.unsubscribe();
    } catch {
      // Ignore auth listener setup when running without browser env.
    }

    return () => {
      active = false;
      window.removeEventListener("ph:cart-sync", handleSync);
      unsubscribeAuth?.();
    };
  }, [disableInitialFetch]);

  const hydrateCart = useCallback((nextCart: CartPayload) => {
    setCart(nextCart);
    setActionError(null);
    setIsLoading(false);
  }, []);

  const openDrawer = useCallback(() => {
    setActionError(null);
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  const clearError = useCallback(() => {
    setActionError(null);
  }, []);

  const updateItemQuantity = useCallback(
    async (itemId: string, quantity: number): Promise<CartMutationResult> => {
      setMutatingItemId(itemId);
      setActionError(null);

      try {
        const res = await fetch(`/api/cart/items/${itemId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity }),
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          cart?: CartPayload;
        };

        if (!res.ok) {
          const message =
            res.status === 401
              ? "Your shopping session expired. Please refresh or add an item again."
              : payload.error ?? "Could not update item quantity.";
          setActionError(message);
          return { ok: false, error: message };
        }

        if (payload.cart) {
          setCart(payload.cart);
        } else {
          await refreshCart();
        }
        return { ok: true };
      } catch {
        const message = "Network error while updating your bag. Please try again.";
        setActionError(message);
        return { ok: false, error: message };
      } finally {
        setMutatingItemId(null);
      }
    },
    [refreshCart]
  );

  const removeItem = useCallback(
    async (itemId: string): Promise<CartMutationResult> => {
      setMutatingItemId(itemId);
      setActionError(null);

      try {
        const res = await fetch(`/api/cart/items/${itemId}`, {
          method: "DELETE",
        });

        const payload = (await res.json().catch(() => ({}))) as {
          error?: string;
          cart?: CartPayload;
        };

        if (!res.ok) {
          const message =
            res.status === 401
              ? "Your shopping session expired. Please refresh or sign in."
              : payload.error ?? "Could not remove item from your bag.";
          setActionError(message);
          return { ok: false, error: message };
        }

        if (payload.cart) {
          setCart(payload.cart);
        } else {
          await refreshCart();
        }
        return { ok: true };
      } catch {
        const message = "Network error while removing item. Please try again.";
        setActionError(message);
        return { ok: false, error: message };
      } finally {
        setMutatingItemId(null);
      }
    },
    [refreshCart]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      isLoading,
      mutatingItemId,
      actionError,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      hydrateCart,
      refreshCart,
      updateItemQuantity,
      removeItem,
      clearError,
      registerTriggerRef,
      restoreFocusToTrigger,
    }),
    [
      cart,
      isLoading,
      mutatingItemId,
      actionError,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      hydrateCart,
      refreshCart,
      updateItemQuantity,
      removeItem,
      clearError,
      registerTriggerRef,
      restoreFocusToTrigger,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  return useContext(CartContext);
}
