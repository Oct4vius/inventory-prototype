/**
 * Checks for routes that use the session cookie. The cookie is SameSite=Lax, which already keeps it
 * off cross-site POSTs; these make a route refuse such requests on its own as well.
 */

/** True when the browser says the request comes from this site (the same check Next runs for server actions). */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  // Behind Vercel's proxy the public host is in x-forwarded-host, possibly as a list.
  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))?.split(",")[0].trim();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** True for `application/json`, with or without parameters such as charset. */
export function isJson(request: Request): boolean {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  return mediaType === "application/json";
}
