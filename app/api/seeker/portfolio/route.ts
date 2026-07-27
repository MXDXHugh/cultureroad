import { env } from "cloudflare:workers";
import { portfolioItemSchema } from "@/domain/applications";
import { ensureDatabase } from "@/db/bootstrap";
import { requireApiUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { formString, redirectError, redirectResponse } from "@/lib/route";
import { assertSameOrigin, enforceRateLimit, SecurityError } from "@/lib/security";

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    await enforceRateLimit(request, "portfolio_create", 20, 60);
    const user = await requireApiUser(["seeker"]);
    const form = await request.formData();
    const operation = formString(form, "operation") || "create";
    const db = await ensureDatabase();
    if (["move_up", "move_down", "delete"].includes(operation)) {
      const itemId = formString(form, "itemId");
      const item = await db
        .prepare(
          `SELECT id, image_keys_json AS imageKeysJson
           FROM portfolio_items WHERE id = ? AND user_id = ? LIMIT 1`,
        )
        .bind(itemId, user.id)
        .first<{ id: string; imageKeysJson: string }>();
      if (!item) throw new Error("not_found");

      if (operation === "delete") {
        if (formString(form, "confirm") !== "on") throw new Error("confirmation_required");
        await db
          .prepare("DELETE FROM portfolio_items WHERE id = ? AND user_id = ?")
          .bind(itemId, user.id)
          .run();
        if (env.FILES) {
          for (const key of safeList(item.imageKeysJson)) await env.FILES.delete(key);
        }
      } else {
        const items = await db
          .prepare(
            `SELECT id FROM portfolio_items WHERE user_id = ?
             ORDER BY sort_order ASC, datetime(created_at) ASC, id ASC`,
          )
          .bind(user.id)
          .all<{ id: string }>();
        const ordered = items.results.map((entry) => entry.id);
        const current = ordered.indexOf(itemId);
        const target = operation === "move_up" ? current - 1 : current + 1;
        if (current >= 0 && target >= 0 && target < ordered.length) {
          [ordered[current], ordered[target]] = [ordered[target], ordered[current]];
          await db.batch(
            ordered.map((id, index) =>
              db
                .prepare(
                  `UPDATE portfolio_items SET sort_order = ?,
                   updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?`,
                )
                .bind(index * 10, id, user.id),
            ),
          );
        }
      }
      await writeAuditLog({
        request,
        actorUserId: user.id,
        action: `portfolio.${operation}`,
        targetType: "portfolio_item",
        targetId: itemId,
      });
      return redirectResponse(request, `/dashboard/seeker/resumes?portfolio=${operation}`);
    }
    if (operation !== "create") throw new Error("invalid_operation");
    const parsed = portfolioItemSchema.safeParse({
      title: formString(form, "title"),
      role: formString(form, "role"),
      year: formString(form, "year") || undefined,
      description: formString(form, "description"),
      skills: formString(form, "skills"),
      videoUrl: formString(form, "videoUrl"),
      externalUrl: formString(form, "externalUrl"),
      sortOrder: formString(form, "sortOrder") || "0",
    });
    if (!parsed.success) {
      return redirectError(request, "/dashboard/seeker/resumes", parsed.error.issues[0]?.message ?? "请检查作品集条目。");
    }
    const itemId = crypto.randomUUID();
    const image = form.get("image");
    const imageKeys: string[] = [];
    if (image instanceof File && image.size > 0) {
      if (
        !IMAGE_TYPES.has(image.type) ||
        !hasAllowedImageExtension(image.name, image.type) ||
        image.size > 5 * 1024 * 1024
      ) {
        throw new SecurityError("图片仅支持 JPEG、PNG 或 WebP，且不得超过 5 MB。");
      }
      const prefix = new Uint8Array(await image.slice(0, 12).arrayBuffer());
      if (!hasImageMagic(prefix, image.type)) throw new SecurityError("图片内容与文件类型不匹配。");
      if (!env.FILES) throw new Error("storage_unavailable");
      const extension = image.type === "image/jpeg" ? "jpg" : image.type.split("/")[1];
      const key = `portfolio/${user.id}/${itemId}.${extension}`;
      await env.FILES.put(key, image.stream(), {
        httpMetadata: { contentType: image.type },
        customMetadata: { ownerUserId: user.id, portfolioItemId: itemId },
      });
      imageKeys.push(key);
    }
    await db
      .prepare(
        `INSERT INTO portfolio_items
         (id, user_id, title, role, year, description, skills_json, image_keys_json,
          video_url, external_url, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        itemId,
        user.id,
        parsed.data.title,
        parsed.data.role || null,
        parsed.data.year ?? null,
        parsed.data.description,
        JSON.stringify(splitList(parsed.data.skills)),
        JSON.stringify(imageKeys),
        parsed.data.videoUrl || null,
        parsed.data.externalUrl || null,
        parsed.data.sortOrder,
      )
      .run();
    await writeAuditLog({
      request,
      actorUserId: user.id,
      action: "portfolio.created",
      targetType: "portfolio_item",
      targetId: itemId,
    });
    return redirectResponse(request, "/dashboard/seeker/resumes?portfolio=1");
  } catch (error) {
    const message =
      error instanceof SecurityError
        ? error.message
        : error instanceof Error && error.message === "storage_unavailable"
          ? "私有作品图片存储尚未配置。"
          : "作品集条目暂时无法保存。";
    return redirectError(request, "/dashboard/seeker/resumes", message);
  }
}

function splitList(value: string) {
  return value
    .split(/[,，]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 30);
}

function hasImageMagic(bytes: Uint8Array, type: string) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") {
    return bytes.slice(0, 8).every((value, index) => value === [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a][index]);
  }
  return (
    new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
    new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
  );
}

function hasAllowedImageExtension(name: string, type: string) {
  const extension = name.toLowerCase().split(".").pop();
  if (type === "image/jpeg") return extension === "jpg" || extension === "jpeg";
  if (type === "image/png") return extension === "png";
  return extension === "webp";
}

function safeList(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}
