import type { MetadataRoute } from "next";
import { POLICIES } from "@/content/policies";
import { ensureDatabase } from "@/db/bootstrap";
import { getPublicSiteUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getPublicSiteUrl();
  const staticRoutes = [
    "",
    "/jobs",
    "/opportunities",
    "/organizations",
    "/resources",
    "/about",
    "/accessibility",
    "/pricing",
  ];
  const db = await ensureDatabase();
  const [jobs, organizations, resources] = await Promise.all([
    db
      .prepare(
        `SELECT slug, COALESCE(updated_at, published_at) AS modifiedAt
         FROM jobs WHERE deleted_at IS NULL
           AND (
             status = 'published'
             OR (status = 'expired' AND datetime(application_deadline) > datetime('now', '-30 days'))
           )`,
      )
      .all<{ slug: string; modifiedAt: string }>(),
    db
      .prepare(
        `SELECT slug, updated_at AS modifiedAt FROM organizations
         WHERE deleted_at IS NULL AND verification_status = 'verified'`,
      )
      .all<{ slug: string; modifiedAt: string }>(),
    db
      .prepare(
        `SELECT slug, COALESCE(updated_at, published_at) AS modifiedAt
         FROM resources WHERE status = 'published'`,
      )
      .all<{ slug: string; modifiedAt: string }>(),
  ]);

  return [
    ...staticRoutes.map((path) => ({
      url: `${base}${path}`,
      lastModified: new Date("2026-07-27"),
      changeFrequency: path === "/jobs" ? ("daily" as const) : ("weekly" as const),
      priority: path === "" ? 1 : path === "/jobs" ? 0.9 : 0.7,
    })),
    ...jobs.results.map((job) => ({
      url: `${base}/jobs/${job.slug}`,
      lastModified: new Date(job.modifiedAt),
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...organizations.results.map((organization) => ({
      url: `${base}/organizations/${organization.slug}`,
      lastModified: new Date(organization.modifiedAt),
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...resources.results.map((resource) => ({
      url: `${base}/resources/${resource.slug}`,
      lastModified: new Date(resource.modifiedAt),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...POLICIES.map((policy) => ({
      url: `${base}/policies/${policy.slug}`,
      lastModified: new Date(policy.updated),
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
}
