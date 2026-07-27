import type { MetadataRoute } from "next";
import { DEMO_JOBS, DEMO_ORGANIZATIONS, DEMO_RESOURCE } from "@/db/demo";
import { POLICIES } from "@/content/policies";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://culturepath.example";
  const staticRoutes = [
    "",
    "/jobs",
    "/organizations",
    "/resources",
    "/about",
    "/accessibility",
    "/pricing",
  ];
  return [
    ...staticRoutes.map((path) => ({
      url: `${base}${path}`,
      lastModified: new Date("2026-07-27"),
      changeFrequency: path === "/jobs" ? ("daily" as const) : ("weekly" as const),
      priority: path === "" ? 1 : path === "/jobs" ? 0.9 : 0.7,
    })),
    ...DEMO_JOBS.map((job) => ({
      url: `${base}/jobs/${job.slug}`,
      lastModified: new Date(job.publishedAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...DEMO_ORGANIZATIONS.map((organization) => ({
      url: `${base}/organizations/${organization.slug}`,
      lastModified: new Date("2026-07-27"),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    {
      url: `${base}/resources/${DEMO_RESOURCE.slug}`,
      lastModified: new Date(DEMO_RESOURCE.publishedAt),
      changeFrequency: "monthly",
      priority: 0.6,
    },
    ...POLICIES.map((policy) => ({
      url: `${base}/policies/${policy.slug}`,
      lastModified: new Date(policy.updated),
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
}
