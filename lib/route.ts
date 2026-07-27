export function redirectResponse(request: Request, path: string, status = 303) {
  return Response.redirect(new URL(path, request.url), status);
}

export function redirectError(request: Request, path: string, message: string, field?: string) {
  const url = new URL(path, request.url);
  url.searchParams.set("error", message);
  if (field) url.searchParams.set("field", field);
  return Response.redirect(url, 303);
}

export function safeReturnPath(value: string | null | undefined, fallback = "/dashboard") {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  try {
    const parsed = new URL(value, "https://culturepath.local");
    if (parsed.origin !== "https://culturepath.local") return fallback;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}

export function formString(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}
