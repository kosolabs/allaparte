import { expect, test } from "@playwright/test";
import { Musician } from "./musician.js";

// What would ruin a rehearsal if it broke. Kosui tests its own components,
// and unit tests cover the logic, so these stay few and check outcomes only.

test("a musician reads an imported score", async ({ page }) => {
  const musician = new Musician(page);
  await page.goto("/");
  await musician.importPiece();
  await musician.openPiece();
  await expect.poll(() => musician.music()).toBeDefined();

  const firstPage = await musician.music();
  await musician.turnPage();
  // Blank for a moment while the page turns.
  await expect
    .poll(async () => (await musician.music()) ?? firstPage)
    .not.toBe(firstPage);
});

test("ink is still there after reopening the app", async ({ page }) => {
  const musician = new Musician(page);
  await page.goto("/");
  await musician.importPiece();
  await musician.openPiece();
  await expect.poll(() => musician.music()).toBeDefined();

  await musician.drawWithPencil();
  await expect(musician.strokes).toHaveCount(1);
  await page.reload();
  await expect(musician.strokes).toHaveCount(1);
});

test("a piece opens offline", async ({ page, context }) => {
  const musician = new Musician(page);
  await page.goto("/");
  await musician.importPiece();
  await musician.openPiece();
  await expect.poll(() => musician.music()).toBeDefined();
  await page.evaluate(() => navigator.serviceWorker.ready);

  await context.setOffline(true);
  await page.reload();
  await expect.poll(() => musician.music()).toBeDefined();
});

test("a band shares a piece and its changes", async ({
  page,
  browser,
  browserName,
}) => {
  test.skip(
    browserName === "webkit",
    "Playwright's WebKit doesn't connect over WebRTC",
  );
  const leader = new Musician(page);
  await page.goto("/");
  const link = await leader.createEnsemble("Band");
  await leader.importPiece();
  await leader.openPiece();
  await expect.poll(() => leader.music()).toBeDefined();

  const context = await browser.newContext();
  const player = new Musician(await context.newPage());
  await player.page.goto(link);
  await player.openPiece();
  await expect.poll(() => player.music()).toBeDefined();

  await leader.writeNote("Fix bar 12");
  await expect(await player.openNote()).toHaveText("Fix bar 12");
  await context.close();
});
