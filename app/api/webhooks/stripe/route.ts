import { ensureDatabase } from "@/db/bootstrap";
import { writeAuditLog } from "@/lib/audit";
import { paymentMatchesOrder, payloadHash, verifyStripeWebhook } from "@/lib/payments";

type StripeEvent = {
  id: string;
  type: string;
  data?: {
    object?: {
      id?: string;
      payment_status?: string;
      payment_intent?: string;
      amount_total?: number;
      amount_refunded?: number;
      currency?: string;
      metadata?: { orderId?: string };
    };
  };
};

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Payment webhook not configured", { status: 503 });
  const signature = request.headers.get("stripe-signature");
  const rawBody = await request.text();
  if (!signature || !(await verifyStripeWebhook(rawBody, signature, secret))) {
    return new Response("Invalid signature", { status: 400 });
  }
  let event: StripeEvent;
  try {
    event = JSON.parse(rawBody) as StripeEvent;
  } catch {
    return new Response("Invalid payload", { status: 400 });
  }
  if (!event.id || !event.type) return new Response("Invalid event", { status: 400 });
  const db = await ensureDatabase();
  const existing = await db
    .prepare("SELECT status FROM webhook_events WHERE provider = 'stripe' AND provider_event_id = ?")
    .bind(event.id)
    .first<{ status: string }>();
  if (existing?.status === "processed") return Response.json({ received: true, replay: true });

  const webhookId = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO webhook_events
       (id, provider, provider_event_id, event_type, payload_hash, status)
       VALUES (?, 'stripe', ?, ?, ?, 'received')
       ON CONFLICT(provider, provider_event_id)
       DO UPDATE SET status = 'received', updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(webhookId, event.id, event.type, await payloadHash(rawBody))
    .run();

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data?.object;
      const orderId = session?.metadata?.orderId;
      if (orderId && session?.payment_status === "paid") {
        const currency = (session.currency ?? "").toUpperCase();
        const order = await db
          .prepare("SELECT amount, currency, status FROM orders WHERE id = ? LIMIT 1")
          .bind(orderId)
          .first<{ amount: number; currency: string; status: string }>();
        if (
          !paymentMatchesOrder(order, {
            amount: session.amount_total,
            currency,
          })
        ) {
          throw new Error("payment_order_mismatch");
        }
        await db.batch([
          db
            .prepare(
              `UPDATE orders SET status = 'paid', provider_checkout_id = ?,
               updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'`,
            )
            .bind(session.id ?? null, orderId),
          db
            .prepare(
              `INSERT OR IGNORE INTO payments
               (id, order_id, provider_payment_id, amount, currency, status)
               VALUES (?, ?, ?, ?, ?, 'succeeded')`,
            )
            .bind(
              crypto.randomUUID(),
              orderId,
              session.payment_intent ?? session.id ?? event.id,
              session.amount_total ?? 0,
              currency,
            ),
        ]);
      }
    } else if (event.type === "charge.refunded") {
      const charge = event.data?.object;
      const providerPaymentId = charge?.payment_intent;
      if (providerPaymentId) {
        const payment = await db
          .prepare(
            `SELECT p.order_id AS orderId, p.amount
             FROM payments p WHERE p.provider_payment_id = ? LIMIT 1`,
          )
          .bind(providerPaymentId)
          .first<{ orderId: string; amount: number }>();
        if (payment) {
          const refunded = Math.max(0, Number(charge?.amount_refunded ?? 0));
          const fullyRefunded = refunded >= payment.amount;
          await db.batch([
            db
              .prepare(
                `UPDATE payments SET status = ?, refund_amount = ?,
                 updated_at = CURRENT_TIMESTAMP WHERE provider_payment_id = ?`,
              )
              .bind(fullyRefunded ? "refunded" : "partially_refunded", refunded, providerPaymentId),
            db
              .prepare(
                `UPDATE orders SET status = ?,
                 updated_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'paid'`,
              )
              .bind(fullyRefunded ? "refunded" : "partially_refunded", payment.orderId),
          ]);
        }
      }
    }
    await db
      .prepare(
        `UPDATE webhook_events SET status = 'processed', processed_at = CURRENT_TIMESTAMP,
         updated_at = CURRENT_TIMESTAMP WHERE provider = 'stripe' AND provider_event_id = ?`,
      )
      .bind(event.id)
      .run();
    await writeAuditLog({
      request,
      actorType: "webhook",
      action: "stripe.webhook_processed",
      targetType: "webhook_event",
      targetId: event.id,
      metadata: { eventType: event.type },
    });
    return Response.json({ received: true });
  } catch {
    await db
      .prepare(
        `UPDATE webhook_events SET status = 'failed', updated_at = CURRENT_TIMESTAMP
         WHERE provider = 'stripe' AND provider_event_id = ?`,
      )
      .bind(event.id)
      .run();
    return new Response("Webhook processing failed", { status: 500 });
  }
}
