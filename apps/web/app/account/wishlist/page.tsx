import { getAuthenticatedCustomer } from "@/app/account/_lib/get-customer";
import {
  WishlistGrid,
  type WishlistDisplayItem,
} from "@/components/account/wishlist-grid";
import { getProductAssetUrl, getVariantAts } from "@/lib/catalogue/utils";

interface JoinedInventory {
  on_hand: number;
  reserved: number;
  safety_stock: number;
}

interface JoinedVariant {
  id: string;
  size: string | null;
  colour: string | null;
  price_paise: number;
  compare_at_paise: number | null;
  is_active: boolean;
  inventory_balances: JoinedInventory | JoinedInventory[] | null;
}

interface JoinedMedia {
  id: string;
  variant_id: string | null;
  storage_key: string;
  media_type: string;
  sort_order: number;
}

interface JoinedProduct {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  status: string;
  product_variants: JoinedVariant[] | null;
  product_media: JoinedMedia[] | null;
}

export default async function WishlistPage() {
  const { supabase, profile } = await getAuthenticatedCustomer(
    "/account/wishlist"
  );

  const { data: rows } = await supabase
    .from("wishlists")
    .select(
      `
      id,
      product_id,
      variant_id,
      created_at,
      products (
        id,
        name,
        slug,
        brand,
        status,
        product_variants (
          id,
          size,
          colour,
          price_paise,
          compare_at_paise,
          is_active,
          inventory_balances (on_hand, reserved, safety_stock)
        ),
        product_media (
          id,
          variant_id,
          storage_key,
          media_type,
          sort_order
        )
      )
    `
    )
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  const displayItems: WishlistDisplayItem[] = [];

  for (const row of rows ?? []) {
    const productRaw = row.products as unknown as JoinedProduct | JoinedProduct[] | null;
    const product = Array.isArray(productRaw) ? productRaw[0] : productRaw;
    if (!product) continue;

    const variants = (product.product_variants ?? []).filter((v) => v.is_active);
    const matchedVariant = row.variant_id
      ? variants.find((v) => v.id === row.variant_id) ?? variants[0] ?? null
      : variants[0] ?? null;

    const pricePaise = matchedVariant?.price_paise ?? 0;
    const compareAtPaise = matchedVariant?.compare_at_paise ?? null;

    const inStock = row.variant_id && matchedVariant
      ? getVariantAts(matchedVariant.inventory_balances) > 0
      : variants.some((v) => getVariantAts(v.inventory_balances) > 0);

    const sortedMedia = [...(product.product_media ?? [])]
      .filter((m) => m.media_type === "image")
      .sort((a, b) => a.sort_order - b.sort_order);

    const variantMedia = row.variant_id
      ? sortedMedia.find((m) => m.variant_id === row.variant_id)
      : undefined;
    const chosenMedia = variantMedia ?? sortedMedia[0] ?? null;

    const variantParts = [
      matchedVariant?.size ? `Size ${matchedVariant.size}` : null,
      matchedVariant?.colour ?? null,
    ].filter(Boolean);

    displayItems.push({
      id: row.id,
      productId: row.product_id,
      variantId: row.variant_id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      variantLabel:
        row.variant_id && variantParts.length > 0
          ? variantParts.join(" · ")
          : null,
      pricePaise,
      compareAtPaise,
      imageUrl: getProductAssetUrl(chosenMedia?.storage_key),
      inStock,
      savedAt: row.created_at,
    });
  }

  return <WishlistGrid initialItems={displayItems} />;
}
