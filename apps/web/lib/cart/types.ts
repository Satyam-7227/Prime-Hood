export type CartLineStatus =
  | "ok"
  | "insufficient_stock"
  | "out_of_stock"
  | "unavailable";

export interface CartItemDTO {
  id: string;
  variantId: string;
  productId: string | null;
  productName: string;
  productSlug: string | null;
  sku: string;
  size: string | null;
  colour: string | null;
  fit: string | null;
  quantity: number;
  unitPricePaise: number;
  compareAtPaise: number | null;
  lineTotalPaise: number;
  imageUrl: string | null;
  availableStock: number;
  maxQuantity: number;
  status: CartLineStatus;
}

export interface CartPayload {
  cartId: string | null;
  isAuthenticated: boolean;
  checkoutAvailable: boolean;
  checkoutReady: boolean;
  items: CartItemDTO[];
  totalQuantity: number;
  subtotalPaise: number;
  hasUnavailableItems: boolean;
  hasInsufficientStock: boolean;
  mergedNotice?: string | null;
}

export const MAX_CART_LINE_QTY = 10;

export const EMPTY_CART_PAYLOAD: CartPayload = {
  cartId: null,
  isAuthenticated: false,
  checkoutAvailable: false,
  checkoutReady: false,
  items: [],
  totalQuantity: 0,
  subtotalPaise: 0,
  hasUnavailableItems: false,
  hasInsufficientStock: false,
  mergedNotice: null,
};
