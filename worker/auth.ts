import { decodeJwt } from "jose";
import { readCookie, setCookie } from "./cookies";
import {
  endedSessionCookie,
  readSession,
  sessionCookie,
  type Session,
} from "./session";

/**
 * Who someone is comes from a login provider, which runs the sign-in page.
 * The browser goes there, comes back to `/auth/callback`, and the provider
 * names the account.
 */
interface LoginProvider {
  start(callback: string, state: string): Response;
  finish(callback: URL): Promise<Session>;
  signOutUrl(session: Session, returnTo: string): string | undefined;
}

const LOGIN_COOKIE = "allaparte_login";
const LOGIN_SECONDS = 10 * 60;

export async function auth(
  request: Request,
  env: Env,
  pathname: string,
): Promise<Response | undefined> {
  switch (pathname) {
    case "/auth/login":
      return login(request, env);
    case "/auth/callback":
      return callback(request, env);
    case "/auth/logout":
      return logout(request, env);
    case "/auth/me":
      // Viritura's editor asks, and has no accounts of its own here.
      return Response.json({ authenticated: false, user: null });
  }
}

function login(request: Request, env: Env): Response {
  const url = new URL(request.url);
  const state = crypto.randomUUID();
  const returnTo = safePath(url.searchParams.get("return"));
  const response = provider(env).start(`${url.origin}/auth/callback`, state);
  response.headers.append(
    "Set-Cookie",
    setCookie(request, LOGIN_COOKIE, `${state} ${returnTo}`, {
      maxAge: LOGIN_SECONDS,
      path: "/auth",
    }),
  );
  return response;
}

async function callback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const [state, returnTo] = readCookie(request, LOGIN_COOKIE)?.split(" ") ?? [];
  if (!state || url.searchParams.get("state") !== state) {
    return new Response("This sign-in expired. Please try again.", {
      status: 400,
    });
  }
  const session = await provider(env).finish(url);
  const response = redirect(safePath(returnTo));
  response.headers.append(
    "Set-Cookie",
    await sessionCookie(request, env, session),
  );
  response.headers.append(
    "Set-Cookie",
    setCookie(request, LOGIN_COOKIE, "", { maxAge: 0, path: "/auth" }),
  );
  return response;
}

async function logout(request: Request, env: Env): Promise<Response> {
  const session = await readSession(request, env);
  const home = new URL("/", request.url).href;
  const response = redirect(
    (session && provider(env).signOutUrl(session, home)) ?? home,
  );
  response.headers.append("Set-Cookie", endedSessionCookie(request));
  return response;
}

/** Only paths on this site, so a link can't send someone elsewhere. */
export function safePath(path: string | null | undefined): string {
  return path?.startsWith("/") && !path.startsWith("//") ? path : "/";
}

function redirect(location: string) {
  return new Response(null, { status: 302, headers: { Location: location } });
}

function provider(env: Env): LoginProvider {
  return env.LOGIN === "dev" ? devLogin : workos(env);
}

const WORKOS = "https://api.workos.com/user_management";

/** WorkOS AuthKit: https://workos.com/docs/reference/user-management */
function workos(env: Env): LoginProvider {
  if (!env.WORKOS_CLIENT_ID || !env.WORKOS_API_KEY) {
    throw new Error("WORKOS_CLIENT_ID and WORKOS_API_KEY must be set");
  }
  return {
    start(callback, state) {
      const query = new URLSearchParams({
        client_id: env.WORKOS_CLIENT_ID,
        redirect_uri: callback,
        response_type: "code",
        provider: "authkit",
        state,
      });
      return redirect(`${WORKOS}/authorize?${query}`);
    },

    async finish(callback) {
      const response = await fetch(`${WORKOS}/authenticate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: env.WORKOS_CLIENT_ID,
          client_secret: env.WORKOS_API_KEY,
          grant_type: "authorization_code",
          code: callback.searchParams.get("code"),
        }),
      });
      if (!response.ok) {
        throw new Error(`WorkOS refused the sign-in: ${await response.text()}`);
      }
      const { user, access_token } =
        await response.json<WorkosAuthentication>();
      const name = [user.first_name, user.last_name].filter(Boolean).join(" ");
      const { sid } = decodeJwt(access_token);
      return {
        id: user.id,
        name: name || user.email,
        email: user.email,
        ...(user.profile_picture_url && { picture: user.profile_picture_url }),
        ...(typeof sid === "string" && { providerSession: sid }),
      };
    },

    signOutUrl({ providerSession }, returnTo) {
      if (!providerSession) return undefined;
      const query = new URLSearchParams({
        session_id: providerSession,
        return_to: returnTo,
      });
      return `${WORKOS}/sessions/logout?${query}`;
    },
  };
}

interface WorkosAuthentication {
  user: {
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    profile_picture_url?: string | null;
  };
  access_token: string;
}

/**
 * For local development: anyone signs in as whatever name they type, with an
 * email made from it, such as ana.lee@example.com for Ana Lee.
 */
const devLogin: LoginProvider = {
  start(callback, state) {
    const html = `<!doctype html>
<meta name="viewport" content="width=device-width">
<title>Sign in</title>
<form action="${callback}" style="font: 16px system-ui; margin: 2em">
  <input type="hidden" name="state" value="${state}">
  <label>Name <input name="name" required autofocus></label>
  <button>Sign in</button>
</form>`;
    return new Response(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },

  async finish(callback) {
    const name = callback.searchParams.get("name")?.trim() || "Musician";
    const handle = name.toLowerCase().replace(/\s+/g, ".");
    return {
      id: `dev:${name.toLowerCase()}`,
      name,
      email: `${handle}@example.com`,
    };
  },

  signOutUrl: () => undefined,
};
