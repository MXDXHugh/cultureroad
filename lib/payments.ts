import { sha256 } from "./crypto";

export function parseStripeSignature(header: string) {
  const parts = header.split(",").map((part) => part.trim().split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  return { timestamp, signatures };
}

export async function verifyStripeWebhook(
  rawBody: string,
  signatureHeader: string,
  secret: string,
  now = Date.now(),
) {
  const { timestamp, signatures } = parseStripeSignature(signatureHeader);
  if (!timestamp || !signatures.length) return false;
  const numericTimestamp = Number(timestamp);
  if (!Number.isFinite(numericTimestamp) || Math.abs(now - numericTimestamp * 1000) > 5 * 60_000) {
    return false;
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const digest = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${rawBody}`),
  );
  const expected = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return signatures.some((signature) => timingSafeHexEqual(signature, expected));
}

export async function payloadHash(rawBody: string) {
  return sha256(rawBody);
}

export function isProcessedWebhookReplay(existingStatus: string | null | undefined) {
  return existingStatus === "processed";
}

export function canGrantPaidOrder(event: {
  type: string;
  paymentStatus?: string;
  orderId?: string;
}) {
  return (
    event.type === "checkout.session.completed" &&
    event.paymentStatus === "paid" &&
    Boolean(event.orderId)
  );
}

export function paymentMatchesOrder(
  order: { amount: number; currency: string; status: string } | null | undefined,
  payment: { amount: number | undefined; currency: string | undefined },
) {
  return Boolean(
    order &&
      order.status === "pending" &&
      payment.amount === order.amount &&
      payment.currency?.toUpperCase() === order.currency.toUpperCase(),
  );
}

function timingSafeHexEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}
