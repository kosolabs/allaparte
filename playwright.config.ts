import { defineConfig, devices } from "@playwright/test";

const APP_PORT = 5181;
const SERVER_PORT = 8797;
const tablet = { viewport: { width: 820, height: 1180 } };

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...tablet } },
    { name: "webkit", use: { ...devices["Desktop Safari"], ...tablet } },
  ],
  webServer: [
    {
      // The service worker, which offline use needs, is only in a real build.
      command: `pnpm build && pnpm preview --port ${APP_PORT}`,
      env: { VITE_SERVER_URL: `http://localhost:${SERVER_PORT}` },
      port: APP_PORT,
    },
    {
      command: `pnpm exec wrangler dev --port ${SERVER_PORT} --inspector-port 9239 --infer-origin-from-routes=false --persist-to .wrangler/e2e`,
      port: SERVER_PORT,
    },
  ],
});
