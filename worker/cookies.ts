export function readCookie(request: Request, name: string): string | undefined {
  for (const pair of request.headers.get("Cookie")?.split(";") ?? []) {
    const [key, ...value] = pair.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return undefined;
}

interface CookieOptions {
  /** Seconds until it expires; 0 deletes it. */
  maxAge: number;
  path?: string;
}

export function setCookie(
  request: Request,
  name: string,
  value: string,
  { maxAge, path = "/" }: CookieOptions,
): string {
  const secure = new URL(request.url).protocol === "https:";
  return [
    `${name}=${encodeURIComponent(value)}`,
    `Max-Age=${maxAge}`,
    `Path=${path}`,
    "HttpOnly",
    "SameSite=Lax",
    secure && "Secure",
  ]
    .filter(Boolean)
    .join("; ");
}
