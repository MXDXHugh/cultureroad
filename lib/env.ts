import { z } from "zod";

const optionalText = (schema: z.ZodString) =>
  z.preprocess((value) => (value === "" ? undefined : value), schema.optional());

const runtimeSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  ADMIN_EMAIL_ALLOWLIST: z.string().default(""),
  TRANSACTIONAL_EMAIL_ENDPOINT: optionalText(z.string().url()),
  TRANSACTIONAL_EMAIL_API_KEY: optionalText(z.string().min(1)),
  TRANSACTIONAL_EMAIL_FROM: z.string().email().default("notifications@example.test"),
  TRANSACTIONAL_EMAIL_MODE: z.enum(["local", "provider"]).optional(),
  TURNSTILE_SECRET_KEY: optionalText(z.string().min(1)),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optionalText(z.string().min(1)),
  CAPTCHA_REQUIRED: z.enum(["true", "false"]).default("false"),
  STRIPE_SECRET_KEY: optionalText(z.string().min(1)),
  STRIPE_WEBHOOK_SECRET: optionalText(z.string().min(1)),
  CRON_SECRET: optionalText(z.string().min(1)),
});

export function getRuntimeEnvironment() {
  const parsed = runtimeSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error("运行环境配置无效；请检查部署平台的变量与 secret。");
  }
  return {
    ...parsed.data,
    TRANSACTIONAL_EMAIL_MODE:
      parsed.data.TRANSACTIONAL_EMAIL_MODE ??
      (process.env.NODE_ENV === "development" ? "local" : "provider"),
  };
}

export function getEmailEnvironment() {
  const runtime = getRuntimeEnvironment();
  if (
    runtime.TRANSACTIONAL_EMAIL_MODE === "provider" &&
    (!runtime.TRANSACTIONAL_EMAIL_ENDPOINT || !runtime.TRANSACTIONAL_EMAIL_API_KEY)
  ) {
    throw new Error("事务邮件 provider 配置不完整。");
  }
  return runtime;
}

export function getPublicSiteUrl() {
  return getRuntimeEnvironment().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
}
