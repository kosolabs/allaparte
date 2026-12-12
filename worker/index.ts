import { auth } from "./auth";
import {
  createEnsemble,
  joinEnsemble,
  listEnsembles,
  memberIdOf,
  registerPiece,
  removeMember,
} from "./ensembles";
import { isInvited } from "./invites";
import { isRegistered, ROOM_NAME } from "./rooms";
import { readSession, sessionCookie, type Session } from "./session";
import { getSound } from "./sounds";

export { RoomSnapshot } from "./room-snapshot";
export { Signaling } from "./signaling";

const ID = "([a-z2-9]{16})";
const JOIN = new RegExp(`^/api/ensembles/${ID}/join$`);
const PIECE = new RegExp(`^/api/ensembles/${ID}/pieces/${ID}$`);
const MEMBER = new RegExp(`^/api/ensembles/${ID}/members/${ID}$`);
const SNAPSHOT = new RegExp(`^/live/room/(${ROOM_NAME})/snapshot$`);
const SOUND = /^\/sounds\/([^/]+)$/;
const LOCATION_HINT = "wnam";

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const origin = allowedOrigin(request, env);

    if (pathname === "/live/signal") return signal(request, env, origin);

    const response =
      request.method === "OPTIONS"
        ? new Response(null, { status: 204 })
        : await route(request, env, pathname);
    return origin ? withCors(response, origin) : response;
  },
} satisfies ExportedHandler<Env>;

function signal(
  request: Request,
  env: Env,
  origin: string | undefined,
): Response | Promise<Response> {
  if (request.headers.get("Upgrade") !== "websocket") {
    return new Response("Expected a WebSocket upgrade", { status: 426 });
  }
  if (!origin) return new Response("Forbidden", { status: 403 });
  const id = env.SIGNALING.idFromName("global");
  return env.SIGNALING.get(id, { locationHint: LOCATION_HINT }).fetch(request);
}

async function route(
  request: Request,
  env: Env,
  pathname: string,
): Promise<Response> {
  const snapshot = SNAPSHOT.exec(pathname);
  if (snapshot && (await isRegistered(env.DB, snapshot[1]))) {
    const id = env.SNAPSHOTS.idFromName(snapshot[1]);
    const stub = env.SNAPSHOTS.get(id, { locationHint: LOCATION_HINT });
    return stub.fetch(request);
  }

  const sound = SOUND.exec(pathname);
  if (sound && request.method === "GET") return getSound(env.SOUNDS, sound[1]);

  if (pathname.startsWith("/auth/")) {
    const response = await auth(request, env, pathname);
    if (response) return response;
  }

  if (pathname.startsWith("/api/")) {
    const session = await readSession(request, env);
    if (!session) return new Response("Sign in first", { status: 401 });
    return api(request, env, pathname, session);
  }

  return new Response("Not found", { status: 404 });
}

async function api(
  request: Request,
  env: Env,
  pathname: string,
  session: Session,
): Promise<Response> {
  if (pathname === "/api/me" && request.method === "GET") {
    const { id, name, email, picture } = session;
    const invited = await isInvited(env.DB, session);
    return Response.json(
      { id, name, email, picture, invited },
      {
        headers: { "Set-Cookie": await sessionCookie(request, env, session) },
      },
    );
  }

  if (pathname === "/api/ensembles") {
    if (request.method === "GET") return listEnsembles(env.DB, session.id);
    if (request.method === "POST") {
      if (!(await isInvited(env.DB, session))) {
        return new Response("Allaparte is currently invite-only", {
          status: 403,
        });
      }
      const { name } = await request.json<{ name?: unknown }>();
      return createEnsemble(env.DB, session.id, name);
    }
  }

  const join = JOIN.exec(pathname);
  if (join && request.method === "POST") {
    return joinEnsemble(env.DB, join[1], session.id);
  }

  const piece = PIECE.exec(pathname);
  if (piece && request.method === "PUT") {
    if (!(await memberIdOf(env.DB, piece[1], session.id))) return forbidden();
    return registerPiece(env.DB, piece[1], piece[2]);
  }

  const member = MEMBER.exec(pathname);
  if (member && request.method === "DELETE") {
    if (!(await memberIdOf(env.DB, member[1], session.id))) return forbidden();
    return removeMember(env.DB, member[1], member[2]);
  }

  return new Response("Not found", { status: 404 });
}

function forbidden() {
  return new Response("Only the ensemble's members can do that", {
    status: 403,
  });
}

function allowedOrigin(request: Request, env: Env): string | undefined {
  const origin = request.headers.get("Origin");
  if (!origin) return undefined;
  const allowed = [
    new URL(request.url).origin,
    ...env.ALLOWED_ORIGINS.split(" "),
  ];
  return allowed.includes(origin) ? origin : undefined;
}

function withCors(response: Response, origin: string): Response {
  const result = new Response(response.body, response);
  result.headers.set("Access-Control-Allow-Origin", origin);
  result.headers.set("Access-Control-Allow-Credentials", "true");
  result.headers.set("Access-Control-Allow-Methods", "GET, PUT, OPTIONS");
  result.headers.set("Access-Control-Allow-Headers", "content-type");
  result.headers.set("Vary", "Origin");
  return result;
}
