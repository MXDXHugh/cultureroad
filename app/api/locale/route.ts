import { cookies } from "next/headers";
import { assertSameOrigin } from "@/lib/security";
import { redirectResponse } from "@/lib/route";

export async function POST(request: Request) {
  assertSameOrigin(request);
  const form = await request.formData();
  const locale = form.get("locale") === "en" ? "en" : "zh-CN";
  const store = await cookies();
  store.set("culturepath_locale", locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 31_536_000,
  });
  const referer = request.headers.get("referer");
  const path = referer ? `${new URL(referer).pathname}${new URL(referer).search}` : "/";
  return redirectResponse(request, path);
}
