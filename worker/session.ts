import { jwtVerify, SignJWT } from "jose";
import { readCookie, setCookie } from "./cookies";

export interface Account {
  id: string;
  name: string;
  email: string;
  picture?: string;
}

/** A signed-in account, and the login provider's session to end with it. */
export interface Session extends Account {
  providerSession?: string;
}

const COOKIE = "allaparte_session";
const LIFETIME_SECONDS = 180 * 24 * 60 * 60;

export async function readSession(
  request: Request,
  env: Env,
): Promise<Session | undefined> {
  const token = readCookie(request, COOKIE);
  if (!token) return undefined;
  try {
    const { payload } = await jwtVerify(token, key(env), {
      algorithms: ["HS256"],
    });
    const { sub, name, email } = payload;
    if (!sub || typeof name !== "string" || typeof email !== "string") {
      return undefined;
    }
    return {
      id: sub,
      name,
      email,
      ...(typeof payload.picture === "string" && { picture: payload.picture }),
      ...(typeof payload.sid === "string" && { providerSession: payload.sid }),
    };
  } catch {
    return undefined;
  }
}

/** A `Set-Cookie` value that keeps the session for its full lifetime again. */
export async function sessionCookie(
  request: Request,
  env: Env,
  { id, name, email, picture, providerSession }: Session,
): Promise<string> {
  const token = await new SignJWT({
    name,
    email,
    picture,
    sid: providerSession,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(id)
    .setIssuedAt()
    .setExpirationTime(`${LIFETIME_SECONDS}s`)
    .sign(key(env));
  return setCookie(request, COOKIE, token, { maxAge: LIFETIME_SECONDS });
}

export function endedSessionCookie(request: Request): string {
  return setCookie(request, COOKIE, "", { maxAge: 0 });
}

/** Without a secret, sessions could be forged, so none are made or read. */
function key(env: Env) {
  if (!env.SESSION_SECRET) throw new Error("SESSION_SECRET must be set");
  return new TextEncoder().encode(env.SESSION_SECRET);
}
