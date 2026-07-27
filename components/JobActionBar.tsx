"use client";

import { useState } from "react";

export function JobActionBar({
  jobId,
  jobSlug,
  applicationMethod,
  externalApplicationUrl,
  accepting,
  labels,
}: {
  jobId: string;
  jobSlug: string;
  applicationMethod: "internal" | "external_url" | "email";
  externalApplicationUrl: string | null;
  accepting: boolean;
  labels: {
    apply: string;
    external: string;
    save: string;
    share: string;
    report: string;
    unavailable: string;
    shared: string;
  };
}) {
  const [shareStatus, setShareStatus] = useState("");
  const returnTo = `/jobs/${jobSlug}`;
  const applyHref =
    applicationMethod === "internal"
      ? `/dashboard/seeker/applications/new?job=${encodeURIComponent(jobId)}`
      : applicationMethod === "external_url" && externalApplicationUrl
        ? `/api/jobs/${jobId}/external`
        : `mailto:?subject=${encodeURIComponent(`Application: ${jobSlug}`)}`;

  async function share() {
    const data = { title: document.title, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else await navigator.clipboard.writeText(window.location.href);
      setShareStatus(labels.shared);
    } catch {
      setShareStatus("");
    }
  }

  return (
    <div className="job-action-bar" aria-label="Job actions">
      {accepting ? (
        <a
          className="button button-accent job-apply-button"
          href={applyHref}
          target={applicationMethod === "external_url" ? "_blank" : undefined}
          rel={applicationMethod === "external_url" ? "noopener noreferrer" : undefined}
        >
          {applicationMethod === "external_url" ? labels.external : labels.apply}
          <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <button className="button job-apply-button" type="button" disabled>
          {labels.unavailable}
        </button>
      )}
      <div className="job-secondary-actions">
        <form action={`/api/jobs/${jobId}/save?returnTo=${encodeURIComponent(returnTo)}`} method="post">
          <button className="text-button" type="submit">
            <span aria-hidden="true">＋</span> {labels.save}
          </button>
        </form>
        <button className="text-button" type="button" onClick={share}>
          <span aria-hidden="true">↗</span> {labels.share}
        </button>
        <a className="text-button" href={`/report?type=job&id=${encodeURIComponent(jobId)}`}>
          <span aria-hidden="true">!</span> {labels.report}
        </a>
      </div>
      <p className="sr-status" aria-live="polite">
        {shareStatus}
      </p>
    </div>
  );
}
