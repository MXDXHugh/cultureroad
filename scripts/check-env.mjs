const strict = process.env.ENV_STRICT === "true";
const issues = [];
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

try {
  const parsed = new URL(siteUrl);
  if (strict && parsed.protocol !== "https:") issues.push("NEXT_PUBLIC_SITE_URL 必须使用 HTTPS");
  if (strict && parsed.hostname.endsWith(".example")) issues.push("NEXT_PUBLIC_SITE_URL 不能使用示例域名");
} catch {
  issues.push("NEXT_PUBLIC_SITE_URL 不是有效 URL");
}

if (strict && !process.env.ADMIN_EMAIL_ALLOWLIST) issues.push("缺少 ADMIN_EMAIL_ALLOWLIST");
if (strict && process.env.TRANSACTIONAL_EMAIL_MODE !== "provider") {
  issues.push("生产环境必须使用 TRANSACTIONAL_EMAIL_MODE=provider");
}
if (process.env.TRANSACTIONAL_EMAIL_MODE === "provider") {
  if (!process.env.TRANSACTIONAL_EMAIL_ENDPOINT) issues.push("缺少 TRANSACTIONAL_EMAIL_ENDPOINT");
  if (!process.env.TRANSACTIONAL_EMAIL_API_KEY) issues.push("缺少 TRANSACTIONAL_EMAIL_API_KEY");
}
if (strict && process.env.CAPTCHA_REQUIRED !== "true") issues.push("生产环境必须启用 CAPTCHA_REQUIRED");
if (process.env.CAPTCHA_REQUIRED === "true") {
  if (!process.env.TURNSTILE_SECRET_KEY) issues.push("缺少 TURNSTILE_SECRET_KEY");
  if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) issues.push("缺少 NEXT_PUBLIC_TURNSTILE_SITE_KEY");
}
if (strict && !process.env.CRON_SECRET) issues.push("缺少至少 24 字符的 CRON_SECRET");
if (process.env.CRON_SECRET && process.env.CRON_SECRET.length < 24) {
  issues.push("CRON_SECRET 长度不足 24 字符");
}
if (process.env.ENABLE_PAYMENTS === "true") {
  if (!process.env.STRIPE_SECRET_KEY) issues.push("启用支付时缺少 STRIPE_SECRET_KEY");
  if (!process.env.STRIPE_WEBHOOK_SECRET) issues.push("启用支付时缺少 STRIPE_WEBHOOK_SECRET");
}

if (issues.length) {
  console.error(`Environment check ${strict ? "failed" : "warnings"}:`);
  for (const issue of issues) console.error(`  - ${issue}`);
  if (strict) process.exit(1);
} else {
  console.log(`Environment check passed (${strict ? "production strict" : "local"} mode).`);
}
