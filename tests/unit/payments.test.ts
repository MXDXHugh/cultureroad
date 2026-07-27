import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  canGrantPaidOrder,
  isProcessedWebhookReplay,
  paymentMatchesOrder,
  parseStripeSignature,
  verifyStripeWebhook,
} from "../../lib/payments";

describe("支付 Webhook", () => {
  it("解析并验证 Stripe 签名", async () => {
    const body = JSON.stringify({ id: "evt_demo", type: "checkout.session.completed" });
    const secret = "whsec_test_only";
    const timestamp = 1_784_870_400;
    const signature = createHmac("sha256", secret)
      .update(`${timestamp}.${body}`)
      .digest("hex");
    const header = `t=${timestamp},v1=${signature}`;
    expect(parseStripeSignature(header)).toEqual({
      timestamp: String(timestamp),
      signatures: [signature],
    });
    await expect(
      verifyStripeWebhook(body, header, secret, timestamp * 1000),
    ).resolves.toBe(true);
  });

  it("拒绝过期签名和不完整付款事件", async () => {
    const body = "{}";
    const secret = "whsec_test_only";
    const timestamp = 1_784_870_400;
    const signature = createHmac("sha256", secret)
      .update(`${timestamp}.${body}`)
      .digest("hex");
    await expect(
      verifyStripeWebhook(body, `t=${timestamp},v1=${signature}`, secret, timestamp * 1000 + 301_000),
    ).resolves.toBe(false);
    expect(canGrantPaidOrder({ type: "checkout.session.completed", paymentStatus: "unpaid", orderId: "o1" })).toBe(false);
    expect(canGrantPaidOrder({ type: "checkout.session.completed", paymentStatus: "paid", orderId: "o1" })).toBe(true);
  });

  it("已处理事件被识别为重放", () => {
    expect(isProcessedWebhookReplay("processed")).toBe(true);
    expect(isProcessedWebhookReplay("failed")).toBe(false);
  });

  it("付款金额、币种和订单状态必须全部匹配", () => {
    expect(
      paymentMatchesOrder(
        { amount: 12000, currency: "CNY", status: "pending" },
        { amount: 12000, currency: "cny" },
      ),
    ).toBe(true);
    expect(
      paymentMatchesOrder(
        { amount: 12000, currency: "CNY", status: "pending" },
        { amount: 100, currency: "CNY" },
      ),
    ).toBe(false);
    expect(
      paymentMatchesOrder(
        { amount: 12000, currency: "CNY", status: "paid" },
        { amount: 12000, currency: "CNY" },
      ),
    ).toBe(false);
  });
});
