import { z } from "zod";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser, requireOrganizationRole } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { assertSameOrigin } from "@/lib/security";

const schema = z.object({ organizationId: z.string().min(1), productCode: z.string().min(1) });

export async function POST(request: Request) {
  assertSameOrigin(request);
  const user = await requireApiUser(["recruiter"]);
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return Response.json({ error: "Invalid checkout request" }, { status: 400 });
  const db = await ensureDatabase();
  const flag = await db.prepare("SELECT enabled FROM feature_flags WHERE key = 'payments'").first<{ enabled: number }>();
  if (!flag?.enabled) return Response.json({ error: "Payments are disabled during beta" }, { status: 409 });
  await requireOrganizationRole(user.id, parsed.data.organizationId, ["owner", "admin"]);
  const product = await db
    .prepare("SELECT id, amount, currency, name_en AS name FROM commerce_products WHERE code = ? AND is_active = 1 LIMIT 1")
    .bind(parsed.data.productCode)
    .first<{ id: string; amount: number; currency: string; name: string }>();
  if (!product) return Response.json({ error: "Product unavailable" }, { status: 404 });
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return Response.json({ error: "Hosted checkout is not configured" }, { status: 503 });
  const orderId = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO orders
       (id, organization_id, purchaser_user_id, product_id, amount, currency, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    )
    .bind(orderId, parsed.data.organizationId, user.id, product.id, product.amount, product.currency)
    .run();
  const origin = new URL(request.url).origin;
  const body = new URLSearchParams({
    mode: "payment",
    "line_items[0][price_data][currency]": product.currency.toLowerCase(),
    "line_items[0][price_data][unit_amount]": String(product.amount),
    "line_items[0][price_data][product_data][name]": product.name,
    "line_items[0][quantity]": "1",
    "metadata[orderId]": orderId,
    success_url: `${origin}/dashboard/recruiter?checkout=success`,
    cancel_url: `${origin}/pricing?checkout=cancelled`,
  });
  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!response.ok) {
    await db.prepare("UPDATE orders SET status = 'failed' WHERE id = ?").bind(orderId).run();
    return Response.json({ error: "Checkout provider unavailable" }, { status: 502 });
  }
  const session = (await response.json()) as { id: string; url: string };
  await db.prepare("UPDATE orders SET provider_checkout_id = ? WHERE id = ?").bind(session.id, orderId).run();
  await writeAuditLog({ request, actorUserId: user.id, action: "checkout.created", targetType: "order", targetId: orderId, organizationId: parsed.data.organizationId });
  return Response.json({ url: session.url });
}
