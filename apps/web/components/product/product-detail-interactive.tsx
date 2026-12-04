"use client";

import { useState } from "react";
import { ProductGallery } from "@/components/product/product-gallery";
import { WishlistToggleButton } from "@/components/product/wishlist-toggle-button";
import {
  AddToCartButton,
  type AddToCartVariant,
} from "@/app/(store)/products/[slug]/add-to-cart-button";
import type { CatalogueProduct } from "@/lib/catalogue/types";

interface ProductDetailInteractiveProps {
  product: CatalogueProduct;
  gstRateBps: number;
  returnPolicyRef: string | null;
}

export function ProductDetailInteractive({
  product,
  gstRateBps,
  returnPolicyRef,
}: ProductDetailInteractiveProps) {
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(
    product.media[0]?.id ?? null
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    product.variants[0]?.id ?? null
  );

  function handleVariantSelect(variant: AddToCartVariant | null) {
    setSelectedVariantId(variant?.id ?? null);
    if (!variant) return;
    const variantMedia = product.media.find((m) => m.variantId === variant.id);
    if (variantMedia) {
      setSelectedMediaId(variantMedia.id);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
      {/* Left: Media Gallery */}
      <div className="lg:col-span-6">
        <ProductGallery
          productName={product.name}
          media={product.media}
          activeMediaId={selectedMediaId}
          onSelectMedia={setSelectedMediaId}
        />
      </div>

      {/* Right: Product Info, Variants & Details */}
      <div className="lg:col-span-6 space-y-8">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-ph-subtle">
            {product.brand && <span>{product.brand}</span>}
            {product.brand && product.category && (
              <span aria-hidden="true">·</span>
            )}
            {product.category && <span>{product.category}</span>}
          </div>

          <h1 className="font-sans text-3xl sm:text-4xl font-semibold tracking-[-0.025em] text-white">
            {product.name}
          </h1>
        </div>

        {/* Variant Selection & Add to Bag */}
        <div className="space-y-3">
          <AddToCartButton
            productId={product.id}
            productSlug={product.slug}
            variants={product.variants}
            availableSizes={product.sizes}
            availableColours={product.colours}
            fallbackPricePaise={product.pricePaise}
            fallbackCompareAtPaise={product.compareAtPaise}
            gstRateBps={gstRateBps}
            onVariantSelect={handleVariantSelect}
          />

          <WishlistToggleButton
            productId={product.id}
            productSlug={product.slug}
            variantId={selectedVariantId}
          />
        </div>

        {/* Real Product Description */}
        {product.description && (
          <div className="border-t border-ph-border pt-6 space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              About This Piece
            </h2>
            <p className="text-sm sm:text-[15px] text-ph-muted leading-relaxed">
              {product.description}
            </p>
          </div>
        )}

        {/* Store Guarantees & Policy Links (Neutral, Verified) */}
        <div className="border-t border-ph-border pt-5 space-y-2 text-xs text-ph-subtle">
          <p>Applicable shipping charges are calculated at checkout before payment.</p>
          <p>Secure checkout powered by Razorpay.</p>
          {returnPolicyRef && <p>Policy reference: {returnPolicyRef}</p>}
        </div>
      </div>
    </div>
  );
}
