/** Cloudflare Worker entry point for the vinext-starter template. */
import { handleImageOptimization, DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";

interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  FILES: R2Bucket;
  CRON_SECRET?: string;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

interface ScheduledEvent {
  scheduledTime: number;
  cron: string;
}

// Image security config. SVG sources with .svg extension auto-skip the
// optimization endpoint on the client side (served directly, no proxy).
// To route SVGs through the optimizer (with security headers), set
// dangerouslyAllowSVG: true in next.config.js and uncomment below:
// const imageConfig: ImageConfig = { dangerouslyAllowSVG: true };

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/_vinext/image") {
      const allowedWidths = [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES];
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, allowedWidths);
    }

    const response = await handler.fetch(request, env, ctx);
    const secured = new Response(response.body, response);
    secured.headers.set("x-content-type-options", "nosniff");
    secured.headers.set("x-frame-options", "DENY");
    secured.headers.set("referrer-policy", "strict-origin-when-cross-origin");
    secured.headers.set("cross-origin-opener-policy", "same-origin");
    secured.headers.set(
      "permissions-policy",
      "camera=(), microphone=(), geolocation=(), payment=(self)",
    );
    const developmentOrigin =
      url.hostname === "localhost" || url.hostname === "127.0.0.1";
    const scriptSource = developmentOrigin
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com"
      : "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com";
    const connectSource = developmentOrigin
      ? "connect-src 'self' ws: wss: https://challenges.cloudflare.com"
      : "connect-src 'self' https://challenges.cloudflare.com";
    secured.headers.set(
      "content-security-policy",
      [
        "default-src 'self'",
        "base-uri 'self'",
        "frame-ancestors 'none'",
        "form-action 'self'",
        "object-src 'none'",
        "img-src 'self' data: blob: https:",
        "font-src 'self' data:",
        "style-src 'self' 'unsafe-inline'",
        scriptSource,
        connectSource,
        "frame-src https://challenges.cloudflare.com",
        "worker-src 'self' blob:",
        ...(developmentOrigin ? [] : ["upgrade-insecure-requests"]),
      ].join("; "),
    );
    if (!developmentOrigin) {
      secured.headers.set(
        "strict-transport-security",
        "max-age=31536000; includeSubDomains",
      );
    }
    if (
      url.pathname.startsWith("/dashboard/") ||
      url.pathname.startsWith("/api/private-files/")
    ) {
      secured.headers.set("cache-control", "private, no-store");
    }
    return secured;
  },
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        if (!env.CRON_SECRET) throw new Error("CRON_SECRET is required for scheduled jobs.");
        const response = await handler.fetch(
          new Request("https://culturepath.internal/api/cron/run", {
            method: "POST",
            headers: { authorization: `Bearer ${env.CRON_SECRET}` },
          }),
          env,
          ctx,
        );
        if (!response.ok) {
          throw new Error(`Scheduled jobs failed with status ${response.status}.`);
        }
      })(),
    );
  },
};

export default worker;
