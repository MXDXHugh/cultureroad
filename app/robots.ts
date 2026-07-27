import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://culturepath.example";
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/jobs/", "/organizations/", "/resources/", "/policies/"],
      disallow: ["/api/", "/auth/", "/dashboard/", "/dev/", "/jobs?"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
