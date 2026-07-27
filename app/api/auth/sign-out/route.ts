import { destroySession } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/security";
import { redirectResponse } from "@/lib/route";

export async function POST(request: Request) {
  assertSameOrigin(request);
  await destroySession();
  return redirectResponse(request, "/");
}
