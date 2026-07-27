import type { MetadataRoute } from "next";
import { getPublicSiteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = getPublicSiteUrl();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/jobs/", "/opportunities/", "/organizations/", "/resources/", "/policies/"],
      disallow: ["/api/", "/auth/", "/dashboard/", "/dev/", "/jobs?"],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
