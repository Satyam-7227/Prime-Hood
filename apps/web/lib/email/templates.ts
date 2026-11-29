import { Resend } from "resend";

let _resend: Resend | null = null;

function getResend(): Resend {
  if (!_resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("Missing RESEND_API_KEY — server only");
    }
    _resend = new Resend(apiKey);
  }
  return _resend;
}

const FROM = process.env.EMAIL_FROM ?? "noreply@primhood.in";

export interface OrderConfirmedEmailData {
  orderNumber: string;
  customerName: string;
  items: Array<{
    name: string;
    size: string;
    colour: string;
    quantity: number;
    unitPriceFormatted: string;
  }>;
  subtotalFormatted: string;
  discountFormatted: string;
  shippingFormatted: string;
  taxFormatted: string;
  totalFormatted: string;
  estimatedDelivery?: string;
  trackingUrl?: string;
}

/**
 * Send order confirmation email.
 * Call this AFTER payment is verified and order is marked paid.
 */
export async function sendOrderConfirmedEmail(to: string, data: OrderConfirmedEmailData) {
  return getResend().emails.send({
    from: `PRIME.HOOD <${FROM}>`,
    to,
    subject: `Order Confirmed — ${data.orderNumber} | PRIME.HOOD`,
    html: buildOrderConfirmedHtml(data),
  });
}

export async function sendShippingUpdateEmail(to: string, data: {
  orderNumber: string;
  customerName: string;
  awb: string;
  courier: string;
  trackingUrl: string;
  estimatedDelivery?: string;
}) {
  return getResend().emails.send({
    from: `PRIME.HOOD <${FROM}>`,
    to,
    subject: `Your order ${data.orderNumber} has shipped! 📦`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#111">Your order has shipped, ${data.customerName}!</h2>
        <p>Order: <strong>${data.orderNumber}</strong></p>
        <p>AWB: <strong>${data.awb}</strong> via ${data.courier}</p>
        <p><a href="${data.trackingUrl}" style="color:#111">Track your order →</a></p>
        ${data.estimatedDelivery ? `<p>Estimated delivery: ${data.estimatedDelivery}</p>` : ""}
        <hr/>
        <p style="font-size:12px;color:#888">PRIME.HOOD | India</p>
      </div>
    `,
  });
}

export async function sendRefundEmail(to: string, data: {
  orderNumber: string;
  customerName: string;
  amountFormatted: string;
  estimatedDays: number;
}) {
  return getResend().emails.send({
    from: `PRIME.HOOD <${FROM}>`,
    to,
    subject: `Refund initiated for order ${data.orderNumber}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
        <h2 style="color:#111">Refund initiated</h2>
        <p>Hi ${data.customerName},</p>
        <p>We have initiated a refund of <strong>${data.amountFormatted}</strong> for order <strong>${data.orderNumber}</strong>.</p>
        <p>It will reflect in your account within ${data.estimatedDays} business days.</p>
        <hr/>
        <p style="font-size:12px;color:#888">PRIME.HOOD | India</p>
      </div>
    `,
  });
}

function buildOrderConfirmedHtml(data: OrderConfirmedEmailData): string {
  const itemsHtml = data.items
    .map(
      (item) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #eee">
          ${item.name}<br/>
          <small style="color:#666">${item.size} / ${item.colour} × ${item.quantity}</small>
        </td>
        <td style="padding:8px 0;border-bottom:1px solid #eee;text-align:right">${item.unitPriceFormatted}</td>
      </tr>`
    )
    .join("");

  return `
    <!DOCTYPE html>
    <html>
    <body style="font-family:Arial,sans-serif;background:#f9f9f9;margin:0;padding:20px">
      <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden">
        <div style="background:#111;padding:30px;text-align:center">
          <h1 style="color:#fff;margin:0;font-size:24px;letter-spacing:4px">PRIME.HOOD</h1>
        </div>
        <div style="padding:30px">
          <h2 style="color:#111">Order Confirmed! 🎉</h2>
          <p>Hi ${data.customerName},</p>
          <p>Your order <strong>${data.orderNumber}</strong> has been confirmed and is being prepared.</p>
          <table width="100%" style="border-collapse:collapse;margin:20px 0">
            ${itemsHtml}
            <tr>
              <td style="padding:6px 0;color:#666">Subtotal</td>
              <td style="padding:6px 0;text-align:right">${data.subtotalFormatted}</td>
            </tr>
            ${data.discountFormatted !== "₹0" ? `
            <tr>
              <td style="padding:6px 0;color:#22c55e">Discount</td>
              <td style="padding:6px 0;text-align:right;color:#22c55e">-${data.discountFormatted}</td>
            </tr>` : ""}
            <tr>
              <td style="padding:6px 0;color:#666">Shipping</td>
              <td style="padding:6px 0;text-align:right">${data.shippingFormatted}</td>
            </tr>
            <tr>
              <td style="padding:6px 0;color:#666">GST</td>
              <td style="padding:6px 0;text-align:right">${data.taxFormatted}</td>
            </tr>
            <tr>
              <td style="padding:10px 0;font-weight:bold;font-size:16px;border-top:2px solid #111">Total</td>
              <td style="padding:10px 0;font-weight:bold;font-size:16px;text-align:right;border-top:2px solid #111">${data.totalFormatted}</td>
            </tr>
          </table>
          ${data.estimatedDelivery ? `<p>Estimated delivery: <strong>${data.estimatedDelivery}</strong></p>` : ""}
          <p style="margin-top:30px;font-size:12px;color:#888">
            For any questions, contact us at support@primhood.in<br/>
            PRIME.HOOD — India
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
}
