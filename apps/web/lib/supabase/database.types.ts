/**
 * Database type definitions — aligned 1:1 with supabase/migrations/001..008.
 * After linking Supabase & pushing migrations, run:
 *   pnpm run db:types
 * to verify or regenerate directly from your live database schema.
 *
 * Money rule: ALL price/amount fields are in PAISE (integer BIGINT).
 * Never store money as floating-point rupees.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserStatus = "active" | "suspended" | "deleted";

export type UserRole =
  | "owner"
  | "admin"
  | "inventory"
  | "fulfilment"
  | "support"
  | "content"
  | "finance"
  | "analyst";

export type ProductStatus = "draft" | "active" | "archived";

export type OrderStatus =
  | "pending_payment"
  | "paid"
  | "processing"
  | "fulfilled"
  | "cancelled"
  | "refunded"
  | "partially_refunded"
  | "failed"
  | "expired";

export type PaymentStatus =
  | "created"
  | "authorized"
  | "captured"
  | "failed"
  | "refunded"
  | "partially_refunded"
  | "expired"
  | "cancelled";

export type ShipmentStatus =
  | "not_fulfilled"
  | "processing"
  | "packed"
  | "shipped"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "ndr"
  | "return_initiated"
  | "returned"
  | "cancelled";

export type ReservationState = "active" | "consumed" | "expired" | "released";

export type StoryVisibility = "private" | "unlisted" | "public";

export type DiscountType = "fixed_paise" | "percentage";

export type ReturnState =
  | "requested"
  | "approved"
  | "rejected"
  | "in_transit"
  | "received"
  | "inspected"
  | "resolved";

export type ReturnResolution = "refund" | "exchange" | "store_credit";

export type PaymentEventState = "pending" | "processed" | "failed" | "skipped";

export type ClaimStatus = "unclaimed" | "claimed" | "transferred";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          auth_user_id: string;
          name: string | null;
          email: string;
          phone: string | null;
          status: UserStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          auth_user_id: string;
          name?: string | null;
          email: string;
          phone?: string | null;
          status?: UserStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          auth_user_id?: string;
          name?: string | null;
          email?: string;
          phone?: string | null;
          status?: UserStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          id: string;
          user_id: string;
          role: UserRole;
          assigned_by: string | null;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          role: UserRole;
          assigned_by?: string | null;
          assigned_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          role?: UserRole;
          assigned_by?: string | null;
          assigned_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      addresses: {
        Row: {
          id: string;
          user_id: string;
          recipient: string;
          phone: string;
          line1: string;
          line2: string | null;
          city: string;
          state: string;
          postal_code: string;
          country: string;
          is_default: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          recipient: string;
          phone: string;
          line1: string;
          line2?: string | null;
          city: string;
          state: string;
          postal_code: string;
          country?: string;
          is_default?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          recipient?: string;
          phone?: string;
          line1?: string;
          line2?: string | null;
          city?: string;
          state?: string;
          postal_code?: string;
          country?: string;
          is_default?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      collections: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          image_key: string | null;
          status: ProductStatus;
          sort_order: number;
          seo: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          image_key?: string | null;
          status?: ProductStatus;
          sort_order?: number;
          seo?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          image_key?: string | null;
          status?: ProductStatus;
          sort_order?: number;
          seo?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          brand: string | null;
          category: string | null;
          status: ProductStatus;
          tax_category: string;
          gst_rate_bps: number;
          seo: Json | null;
          return_policy_ref: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          brand?: string | null;
          category?: string | null;
          status?: ProductStatus;
          tax_category?: string;
          gst_rate_bps?: number;
          seo?: Json | null;
          return_policy_ref?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          description?: string | null;
          brand?: string | null;
          category?: string | null;
          status?: ProductStatus;
          tax_category?: string;
          gst_rate_bps?: number;
          seo?: Json | null;
          return_policy_ref?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      product_collections: {
        Row: {
          product_id: string;
          collection_id: string;
          sort_order: number;
        };
        Insert: {
          product_id: string;
          collection_id: string;
          sort_order?: number;
        };
        Update: {
          product_id?: string;
          collection_id?: string;
          sort_order?: number;
        };
        Relationships: [
          {
            foreignKeyName: "product_collections_collection_id_fkey";
            columns: ["collection_id"];
            isOneToOne: false;
            referencedRelation: "collections";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_collections_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          }
        ];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          sku: string;
          size: string | null;
          colour: string | null;
          fit: string | null;
          price_paise: number;
          compare_at_paise: number | null;
          barcode: string | null;
          weight_grams: number | null;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          sku: string;
          size?: string | null;
          colour?: string | null;
          fit?: string | null;
          price_paise: number;
          compare_at_paise?: number | null;
          barcode?: string | null;
          weight_grams?: number | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          sku?: string;
          size?: string | null;
          colour?: string | null;
          fit?: string | null;
          price_paise?: number;
          compare_at_paise?: number | null;
          barcode?: string | null;
          weight_grams?: number | null;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          }
        ];
      };
      product_media: {
        Row: {
          id: string;
          product_id: string;
          variant_id: string | null;
          storage_key: string;
          alt_text: string | null;
          sort_order: number;
          media_type: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          variant_id?: string | null;
          storage_key: string;
          alt_text?: string | null;
          sort_order?: number;
          media_type?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          variant_id?: string | null;
          storage_key?: string;
          alt_text?: string | null;
          sort_order?: number;
          media_type?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "product_media_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "product_media_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          }
        ];
      };
      inventory_locations: {
        Row: {
          id: string;
          name: string;
          address: string | null;
          active: boolean;
        };
        Insert: {
          id: string;
          name: string;
          address?: string | null;
          active?: boolean;
        };
        Update: {
          id?: string;
          name?: string;
          address?: string | null;
          active?: boolean;
        };
        Relationships: [];
      };
      inventory_balances: {
        Row: {
          variant_id: string;
          location_id: string;
          on_hand: number;
          reserved: number;
          safety_stock: number;
          updated_at: string;
        };
        Insert: {
          variant_id: string;
          location_id: string;
          on_hand?: number;
          reserved?: number;
          safety_stock?: number;
          updated_at?: string;
        };
        Update: {
          variant_id?: string;
          location_id?: string;
          on_hand?: number;
          reserved?: number;
          safety_stock?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_balances_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_balances_location_id_fkey";
            columns: ["location_id"];
            isOneToOne: false;
            referencedRelation: "inventory_locations";
            referencedColumns: ["id"];
          }
        ];
      };
      inventory_reservations: {
        Row: {
          id: string;
          reference: string;
          variant_id: string;
          location_id: string;
          quantity: number;
          expires_at: string;
          state: ReservationState;
          created_at: string;
        };
        Insert: {
          id?: string;
          reference: string;
          variant_id: string;
          location_id: string;
          quantity: number;
          expires_at: string;
          state?: ReservationState;
          created_at?: string;
        };
        Update: {
          id?: string;
          reference?: string;
          variant_id?: string;
          location_id?: string;
          quantity?: number;
          expires_at?: string;
          state?: ReservationState;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_reservations_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          }
        ];
      };
      inventory_movements: {
        Row: {
          id: string;
          variant_id: string;
          location_id: string;
          delta: number;
          reason: string;
          reference: string | null;
          actor_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          variant_id: string;
          location_id: string;
          delta: number;
          reason: string;
          reference?: string | null;
          actor_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          variant_id?: string;
          location_id?: string;
          delta?: number;
          reason?: string;
          reference?: string | null;
          actor_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_movements_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          }
        ];
      };
      reviews: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          rating: number;
          title: string | null;
          body: string | null;
          verified_purchase: boolean;
          moderation_status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          rating: number;
          title?: string | null;
          body?: string | null;
          verified_purchase?: boolean;
          moderation_status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          rating?: number;
          title?: string | null;
          body?: string | null;
          verified_purchase?: boolean;
          moderation_status?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      wishlists: {
        Row: {
          id: string;
          user_id: string;
          product_id: string;
          variant_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          product_id: string;
          variant_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          product_id?: string;
          variant_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "wishlists_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "wishlists_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      coupons: {
        Row: {
          id: string;
          code: string;
          discount_type: DiscountType;
          discount_value: number;
          minimum_order_paise: number;
          usage_limit: number | null;
          per_customer_limit: number;
          usage_count: number;
          valid_from: string;
          valid_to: string | null;
          eligible_product_ids: string[] | null;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          discount_type: DiscountType;
          discount_value: number;
          minimum_order_paise?: number;
          usage_limit?: number | null;
          per_customer_limit?: number;
          usage_count?: number;
          valid_from?: string;
          valid_to?: string | null;
          eligible_product_ids?: string[] | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          code?: string;
          discount_type?: DiscountType;
          discount_value?: number;
          minimum_order_paise?: number;
          usage_limit?: number | null;
          per_customer_limit?: number;
          usage_count?: number;
          valid_from?: string;
          valid_to?: string | null;
          eligible_product_ids?: string[] | null;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      carts: {
        Row: {
          id: string;
          user_id: string | null;
          session_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          session_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          session_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      cart_items: {
        Row: {
          id: string;
          cart_id: string;
          variant_id: string;
          quantity: number;
          price_paise_snapshot: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          cart_id: string;
          variant_id: string;
          quantity: number;
          price_paise_snapshot: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          cart_id?: string;
          variant_id?: string;
          quantity?: number;
          price_paise_snapshot?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cart_items_cart_id_fkey";
            columns: ["cart_id"];
            isOneToOne: false;
            referencedRelation: "carts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          }
        ];
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          user_id: string;
          address_snapshot: Json;
          coupon_code: string | null;
          subtotal_paise: number;
          discount_paise: number;
          shipping_paise: number;
          tax_paise: number;
          total_paise: number;
          status: OrderStatus;
          notes: string | null;
          idempotency_key: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_number: string;
          user_id: string;
          address_snapshot: Json;
          coupon_code?: string | null;
          subtotal_paise: number;
          discount_paise?: number;
          shipping_paise?: number;
          tax_paise?: number;
          total_paise: number;
          status?: OrderStatus;
          notes?: string | null;
          idempotency_key: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_number?: string;
          user_id?: string;
          address_snapshot?: Json;
          coupon_code?: string | null;
          subtotal_paise?: number;
          discount_paise?: number;
          shipping_paise?: number;
          tax_paise?: number;
          total_paise?: number;
          status?: OrderStatus;
          notes?: string | null;
          idempotency_key?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          }
        ];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          variant_id: string | null;
          sku_snapshot: string;
          item_snapshot: Json;
          quantity: number;
          unit_price_paise: number;
          tax_paise: number;
          reservation_ref: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          variant_id?: string | null;
          sku_snapshot: string;
          item_snapshot: Json;
          quantity: number;
          unit_price_paise: number;
          tax_paise?: number;
          reservation_ref?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          variant_id?: string | null;
          sku_snapshot?: string;
          item_snapshot?: Json;
          quantity?: number;
          unit_price_paise?: number;
          tax_paise?: number;
          reservation_ref?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_variant_id_fkey";
            columns: ["variant_id"];
            isOneToOne: false;
            referencedRelation: "product_variants";
            referencedColumns: ["id"];
          }
        ];
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          provider: string;
          provider_order_id: string;
          provider_payment_id: string | null;
          amount_paise: number;
          currency: string;
          status: PaymentStatus;
          method: string | null;
          verified_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          provider?: string;
          provider_order_id: string;
          provider_payment_id?: string | null;
          amount_paise: number;
          currency?: string;
          status?: PaymentStatus;
          method?: string | null;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          provider?: string;
          provider_order_id?: string;
          provider_payment_id?: string | null;
          amount_paise?: number;
          currency?: string;
          status?: PaymentStatus;
          method?: string | null;
          verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          }
        ];
      };
      payment_events: {
        Row: {
          id: string;
          provider_event_id: string;
          payment_id: string | null;
          raw_payload_ref: string;
          signature_valid: boolean;
          processing_state: PaymentEventState;
          error_message: string | null;
          received_at: string;
          processed_at: string | null;
        };
        Insert: {
          id?: string;
          provider_event_id: string;
          payment_id?: string | null;
          raw_payload_ref: string;
          signature_valid: boolean;
          processing_state?: PaymentEventState;
          error_message?: string | null;
          received_at?: string;
          processed_at?: string | null;
        };
        Update: {
          id?: string;
          provider_event_id?: string;
          payment_id?: string | null;
          raw_payload_ref?: string;
          signature_valid?: boolean;
          processing_state?: PaymentEventState;
          error_message?: string | null;
          received_at?: string;
          processed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "payment_events_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          }
        ];
      };
      refunds: {
        Row: {
          id: string;
          payment_id: string;
          amount_paise: number;
          reason: string;
          provider_refund_id: string | null;
          status: "pending" | "processed" | "failed";
          idempotency_key: string;
          initiated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          payment_id: string;
          amount_paise: number;
          reason: string;
          provider_refund_id?: string | null;
          status?: "pending" | "processed" | "failed";
          idempotency_key: string;
          initiated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          payment_id?: string;
          amount_paise?: number;
          reason?: string;
          provider_refund_id?: string | null;
          status?: "pending" | "processed" | "failed";
          idempotency_key?: string;
          initiated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "refunds_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: false;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          }
        ];
      };
      coupon_usages: {
        Row: {
          id: string;
          coupon_id: string;
          user_id: string;
          order_id: string;
          used_at: string;
        };
        Insert: {
          id?: string;
          coupon_id: string;
          user_id: string;
          order_id: string;
          used_at?: string;
        };
        Update: {
          id?: string;
          coupon_id?: string;
          user_id?: string;
          order_id?: string;
          used_at?: string;
        };
        Relationships: [];
      };
      shipments: {
        Row: {
          id: string;
          order_id: string;
          provider: string;
          provider_order_id: string | null;
          provider_shipment_id: string | null;
          awb: string | null;
          courier: string | null;
          label_url: string | null;
          status: ShipmentStatus;
          tracking_events: Json | null;
          shipped_at: string | null;
          delivered_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          provider?: string;
          provider_order_id?: string | null;
          provider_shipment_id?: string | null;
          awb?: string | null;
          courier?: string | null;
          label_url?: string | null;
          status?: ShipmentStatus;
          tracking_events?: Json | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          provider?: string;
          provider_order_id?: string | null;
          provider_shipment_id?: string | null;
          awb?: string | null;
          courier?: string | null;
          label_url?: string | null;
          status?: ShipmentStatus;
          tracking_events?: Json | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          }
        ];
      };
      returns: {
        Row: {
          id: string;
          order_item_id: string;
          reason: string;
          evidence_keys: string[] | null;
          quantity: number;
          state: ReturnState;
          reverse_shipment_id: string | null;
          refund_id: string | null;
          exchange_order_id: string | null;
          resolution: ReturnResolution | null;
          staff_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_item_id: string;
          reason: string;
          evidence_keys?: string[] | null;
          quantity: number;
          state?: ReturnState;
          reverse_shipment_id?: string | null;
          refund_id?: string | null;
          exchange_order_id?: string | null;
          resolution?: ReturnResolution | null;
          staff_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_item_id?: string;
          reason?: string;
          evidence_keys?: string[] | null;
          quantity?: number;
          state?: ReturnState;
          reverse_shipment_id?: string | null;
          refund_id?: string | null;
          exchange_order_id?: string | null;
          resolution?: ReturnResolution | null;
          staff_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "returns_order_item_id_fkey";
            columns: ["order_item_id"];
            isOneToOne: false;
            referencedRelation: "order_items";
            referencedColumns: ["id"];
          }
        ];
      };
      designs: {
        Row: {
          id: string;
          name: string;
          design_ref: string;
          recognition_method: string;
          descriptor_version: string;
          active: boolean;
          created_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          design_ref: string;
          recognition_method?: string;
          descriptor_version?: string;
          active?: boolean;
          created_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          design_ref?: string;
          recognition_method?: string;
          descriptor_version?: string;
          active?: boolean;
          created_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      design_descriptors: {
        Row: {
          id: string;
          design_id: string;
          descriptor_data: string;
          keypoints_data: string;
          image_width: number;
          image_height: number;
          version: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          design_id: string;
          descriptor_data: string;
          keypoints_data: string;
          image_width: number;
          image_height: number;
          version?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          design_id?: string;
          descriptor_data?: string;
          keypoints_data?: string;
          image_width?: number;
          image_height?: number;
          version?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "design_descriptors_design_id_fkey";
            columns: ["design_id"];
            isOneToOne: false;
            referencedRelation: "designs";
            referencedColumns: ["id"];
          }
        ];
      };
      physical_items: {
        Row: {
          id: string;
          design_id: string;
          visual_signature_id: string;
          owner_id: string | null;
          claim_status: ClaimStatus;
          order_item_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          design_id: string;
          visual_signature_id: string;
          owner_id?: string | null;
          claim_status?: ClaimStatus;
          order_item_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          design_id?: string;
          visual_signature_id?: string;
          owner_id?: string | null;
          claim_status?: ClaimStatus;
          order_item_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "physical_items_design_id_fkey";
            columns: ["design_id"];
            isOneToOne: false;
            referencedRelation: "designs";
            referencedColumns: ["id"];
          }
        ];
      };
      stories: {
        Row: {
          id: string;
          physical_item_id: string;
          owner_id: string;
          visibility: StoryVisibility;
          content: string | null;
          media_keys: string[] | null;
          share_token: string | null;
          deleted: boolean;
          deleted_at: string | null;
          moderation_state: "pending" | "approved" | "removed";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          physical_item_id: string;
          owner_id: string;
          visibility?: StoryVisibility;
          content?: string | null;
          media_keys?: string[] | null;
          share_token?: string | null;
          deleted?: boolean;
          deleted_at?: string | null;
          moderation_state?: "pending" | "approved" | "removed";
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          physical_item_id?: string;
          owner_id?: string;
          visibility?: StoryVisibility;
          content?: string | null;
          media_keys?: string[] | null;
          share_token?: string | null;
          deleted?: boolean;
          deleted_at?: string | null;
          moderation_state?: "pending" | "approved" | "removed";
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "stories_physical_item_id_fkey";
            columns: ["physical_item_id"];
            isOneToOne: true;
            referencedRelation: "physical_items";
            referencedColumns: ["id"];
          }
        ];
      };
      story_reports: {
        Row: {
          id: string;
          story_id: string;
          reporter_id: string | null;
          reason: string;
          details: string | null;
          status: "open" | "reviewed" | "dismissed";
          created_at: string;
        };
        Insert: {
          id?: string;
          story_id: string;
          reporter_id?: string | null;
          reason: string;
          details?: string | null;
          status?: "open" | "reviewed" | "dismissed";
          created_at?: string;
        };
        Update: {
          id?: string;
          story_id?: string;
          reporter_id?: string | null;
          reason?: string;
          details?: string | null;
          status?: "open" | "reviewed" | "dismissed";
          created_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_role: UserRole | null;
          action: string;
          entity: string;
          entity_id: string | null;
          before_summary: Json | null;
          after_summary: Json | null;
          ip: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          actor_role?: UserRole | null;
          action: string;
          entity: string;
          entity_id?: string | null;
          before_summary?: Json | null;
          after_summary?: Json | null;
          ip?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          actor_role?: UserRole | null;
          action?: string;
          entity?: string;
          entity_id?: string | null;
          before_summary?: Json | null;
          after_summary?: Json | null;
          ip?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      current_user_id: {
        Args: Record<string, never>;
        Returns: string;
      };
      generate_order_number: {
        Args: Record<string, never>;
        Returns: string;
      };
      reserve_inventory: {
        Args: {
          p_variant_id: string;
          p_location_id: string;
          p_quantity: number;
          p_reference: string;
          p_expires_at: string;
        };
        Returns: string;
      };
      consume_reservation: {
        Args: {
          p_reference: string;
          p_order_id: string;
        };
        Returns: undefined;
      };
      release_reservation: {
        Args: {
          p_reference: string;
          p_reason: string;
        };
        Returns: undefined;
      };
      cleanup_expired_reservations: {
        Args: Record<string, never>;
        Returns: number;
      };
      get_story_by_share_token: {
        Args: { p_token: string };
        Returns: Database["public"]["Tables"]["stories"]["Row"][];
      };
    };
    Enums: {
      user_status: UserStatus;
      user_role: UserRole;
      product_status: ProductStatus;
      order_status: OrderStatus;
      payment_status: PaymentStatus;
      shipment_status: ShipmentStatus;
      reservation_state: ReservationState;
      story_visibility: StoryVisibility;
      discount_type: DiscountType;
      return_state: ReturnState;
      return_resolution: ReturnResolution;
      payment_event_state: PaymentEventState;
      claim_status: ClaimStatus;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
