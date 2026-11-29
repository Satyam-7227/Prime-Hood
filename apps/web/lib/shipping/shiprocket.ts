/**
 * Shiprocket API adapter — server-side only.
 *
 * Always use server-side credentials. Never expose Shiprocket
 * credentials or JWT tokens to the browser.
 *
 * Token refresh: Shiprocket JWT expires every 24h.
 * We cache the token in Redis and refresh before expiry.
 */

import { redis } from "@/lib/redis/client";

const BASE_URL = "https://apiv2.shiprocket.in/v1/external";
const CACHE_KEY = "shiprocket:jwt";
const TOKEN_TTL_SECONDS = 23 * 60 * 60; // 23 hours (expires at 24h)

interface ShiprocketAuthResponse {
  token: string;
}

async function getAuthToken(): Promise<string> {
  // Try cached token first
  const cached = await redis.get<string>(CACHE_KEY);
  if (cached) return cached;

  // Fetch new token
  const email = process.env.SHIPROCKET_EMAIL;
  const password = process.env.SHIPROCKET_PASSWORD;

  if (!email || !password) {
    throw new Error("Shiprocket credentials not configured");
  }

  const response = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    throw new Error(`Shiprocket auth failed: ${response.status}`);
  }

  const data: ShiprocketAuthResponse = await response.json();

  // Cache token
  await redis.setex(CACHE_KEY, TOKEN_TTL_SECONDS, data.token);

  return data.token;
}

async function shiprocketFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = await getAuthToken();

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  // Handle token expiry — invalidate cache and retry once
  if (response.status === 401) {
    await redis.del(CACHE_KEY);
    const freshToken = await getAuthToken();

    return fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${freshToken}`,
        ...options.headers,
      },
    });
  }

  return response;
}

/** Check if a pincode is serviceable */
export async function checkServiceability(params: {
  pickupPostcode: string;
  deliveryPostcode: string;
  weightGrams: number;
  codAmount?: number;
}) {
  const url = new URLSearchParams({
    pickup_postcode: params.pickupPostcode,
    delivery_postcode: params.deliveryPostcode,
    weight: (params.weightGrams / 1000).toFixed(2), // kg
    cod: params.codAmount ? "1" : "0",
  });

  const response = await shiprocketFetch(
    `/courier/serviceability?${url.toString()}`
  );

  if (!response.ok) {
    throw new Error(`Serviceability check failed: ${response.status}`);
  }

  return response.json();
}

/** Create a Shiprocket order after payment is confirmed */
export async function createShiprocketOrder(orderData: Record<string, unknown>) {
  const response = await shiprocketFetch("/orders/create/adhoc", {
    method: "POST",
    body: JSON.stringify(orderData),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Shiprocket order creation failed: ${response.status} ${error}`);
  }

  return response.json();
}

/** Create a shipment and get AWB */
export async function createShipment(shipmentData: Record<string, unknown>) {
  const response = await shiprocketFetch("/shipments/create/forward-shipment", {
    method: "POST",
    body: JSON.stringify(shipmentData),
  });

  if (!response.ok) {
    throw new Error(`Shipment creation failed: ${response.status}`);
  }

  return response.json();
}

/** Get tracking information for an AWB */
export async function trackShipment(awb: string) {
  const response = await shiprocketFetch(
    `/courier/track/awb/${encodeURIComponent(awb)}`
  );

  if (!response.ok) {
    throw new Error(`Tracking fetch failed: ${response.status}`);
  }

  return response.json();
}

/** Cancel an order/shipment (before dispatch) */
export async function cancelShiprocketOrder(ids: number[]) {
  const response = await shiprocketFetch("/orders/cancel", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });

  if (!response.ok) {
    throw new Error(`Order cancellation failed: ${response.status}`);
  }

  return response.json();
}

/** Generate shipping label */
export async function generateLabel(shipmentId: number) {
  const response = await shiprocketFetch("/courier/generate/label", {
    method: "POST",
    body: JSON.stringify({ shipment_id: [shipmentId] }),
  });

  if (!response.ok) {
    throw new Error(`Label generation failed: ${response.status}`);
  }

  return response.json();
}

/** Create a return order */
export async function createReturnOrder(returnData: Record<string, unknown>) {
  const response = await shiprocketFetch("/orders/return", {
    method: "POST",
    body: JSON.stringify(returnData),
  });

  if (!response.ok) {
    throw new Error(`Return order creation failed: ${response.status}`);
  }

  return response.json();
}
