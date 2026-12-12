import { expect, test } from "vitest";
import { safePath } from "./auth";
import { readSession, sessionCookie } from "./session";

const env = { SESSION_SECRET: "secret" } as Env;

async function signIn(url: string, secret = env.SESSION_SECRET) {
  const setCookie = await sessionCookie(
    new Request(url),
    { ...env, SESSION_SECRET: secret },
    {
      id: "user_1",
      name: "Ana",
      email: "ana@example.com",
      picture: "https://pictures.example/ana.jpg",
      providerSession: "session_1",
    },
  );
  return { setCookie, cookie: setCookie.split(";")[0] };
}

test("a session cookie is read back as the account that signed in", async () => {
  const { cookie } = await signIn("https://app.allaparte.com/api/me");
  const request = new Request("https://app.allaparte.com/api/ensembles", {
    headers: { Cookie: `other=1; ${cookie}` },
  });
  expect(await readSession(request, env)).toEqual({
    id: "user_1",
    name: "Ana",
    email: "ana@example.com",
    picture: "https://pictures.example/ana.jpg",
    providerSession: "session_1",
  });
});

test("a session cookie signed with another secret is refused", async () => {
  const { cookie } = await signIn("https://app.allaparte.com/", "forged");
  const request = new Request("https://app.allaparte.com/api/me", {
    headers: { Cookie: cookie },
  });
  expect(await readSession(request, env)).toBeUndefined();
});

test("without a secret, no session is made or accepted", async () => {
  const { cookie } = await signIn("https://app.allaparte.com/");
  const request = new Request("https://app.allaparte.com/api/me", {
    headers: { Cookie: cookie },
  });
  const unset = { SESSION_SECRET: "" } as Env;
  expect(await readSession(request, unset)).toBeUndefined();
  await expect(
    sessionCookie(request, unset, {
      id: "user_1",
      name: "Ana",
      email: "ana@example.com",
    }),
  ).rejects.toThrow();
});

test("sign-in only returns to paths on this site", () => {
  expect(safePath("/e/abc?x=1")).toBe("/e/abc?x=1");
  expect(safePath("//evil.example/")).toBe("/");
  expect(safePath("https://evil.example/")).toBe("/");
  expect(safePath(null)).toBe("/");
});
