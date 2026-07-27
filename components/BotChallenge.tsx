import Script from "next/script";

export function BotChallenge({
  siteKey,
  locale,
}: {
  siteKey: string;
  locale: "zh-CN" | "en";
}) {
  return (
    <div className="bot-challenge">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
      />
      <div
        className="cf-turnstile"
        data-sitekey={siteKey}
        data-theme="light"
        data-language={locale === "en" ? "en" : "zh-cn"}
      />
      <p>{locale === "en" ? "Complete the anti-bot check." : "请完成机器人防护验证。"}</p>
    </div>
  );
}
