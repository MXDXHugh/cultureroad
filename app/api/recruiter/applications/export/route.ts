import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET(request: Request) {
  const user = await requireApiUser(["recruiter"]);
  const db = await ensureDatabase();
  const rows = await db
    .prepare(
      `SELECT j.title AS jobTitle, p.display_name AS candidateName, u.email,
       a.stage, a.submitted_at AS submittedAt
       FROM applications a JOIN jobs j ON j.id = a.job_id
       JOIN organization_members m ON m.organization_id = j.organization_id
       JOIN users u ON u.id = a.seeker_user_id
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE m.user_id = ? AND m.accepted_at IS NOT NULL AND a.status = 'submitted'
         AND m.role IN ('owner','admin','recruiter')
       ORDER BY datetime(a.submitted_at) DESC`,
    )
    .bind(user.id)
    .all<{ jobTitle: string; candidateName: string; email: string; stage: string; submittedAt: string }>();
  const csv = [
    ["Job", "Candidate", "Email", "Stage", "Submitted"],
    ...rows.results.map((row) => [row.jobTitle, row.candidateName, row.email, row.stage, row.submittedAt]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  await writeAuditLog({
    request,
    actorUserId: user.id,
    action: "applications.exported",
    targetType: "application_export",
    metadata: { rowCount: rows.results.length },
  });
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="culturepath-applications-${new Date().toISOString().slice(0, 10)}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
}
