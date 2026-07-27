import { ensureDatabase } from "@/db/bootstrap";
import { sha256 } from "./security";

export type AuditInput = {
  request?: Request;
  actorUserId?: string | null;
  actorType?: "user" | "system" | "webhook";
  action: string;
  targetType: string;
  targetId?: string | null;
  organizationId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
};

export async function writeAuditLog(input: AuditInput) {
  const db = await ensureDatabase();
  const rawIp =
    input.request?.headers.get("cf-connecting-ip") ??
    input.request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const safeMetadata = Object.fromEntries(
    Object.entries(input.metadata ?? {}).filter(
      ([key]) => !/password|token|resume|document|body|content/i.test(key),
    ),
  );
  await db
    .prepare(
      `INSERT INTO audit_logs
       (id, actor_user_id, actor_type, action, target_type, target_id, organization_id,
        request_id, ip_hash, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      crypto.randomUUID(),
      input.actorUserId ?? null,
      input.actorType ?? "user",
      input.action,
      input.targetType,
      input.targetId ?? null,
      input.organizationId ?? null,
      input.request?.headers.get("x-request-id")?.slice(0, 120) ?? crypto.randomUUID(),
      rawIp ? await sha256(rawIp) : null,
      JSON.stringify(safeMetadata),
    )
    .run();
}
