import type { DisplayList, LayoutWorker } from "#viritura/engine";
import { expect, test } from "vitest";
import { Layouts, type LayoutRequest } from "./layouts.js";

function request(title: string, pageWidth = 800): LayoutRequest {
  return { mnx: { title }, options: { pageWidth, spatium: 7 } };
}

/** Layouts whose workers log what they lay out, failing on "broken". */
function logged() {
  const laid: string[] = [];
  let workers = 0;
  const layouts = new Layouts(async () => {
    workers++;
    return {
      async layout(mnx) {
        const { title } = mnx as { title: string };
        laid.push(title);
        if (title === "broken") throw new Error("Can't lay this out");
        return { title } as unknown as DisplayList;
      },
      dispose() {},
    } satisfies LayoutWorker;
  });
  return { layouts, laid, workers: () => workers };
}

test("a score is laid out again only if something about it changed", async () => {
  const { layouts, laid } = logged();
  const first = await layouts.lay(request("tigre"));
  expect(await layouts.lay(request("tigre"))).toBe(first);
  expect(laid).toEqual(["tigre"]);
  await layouts.lay(request("tigre", 400));
  expect(laid).toEqual(["tigre", "tigre"]);
});

test("the score asked for last goes ahead of those waiting", async () => {
  const { layouts, laid } = logged();
  await Promise.all(
    ["on screen", "prepared", "turned to"].map((title) =>
      layouts.lay(request(title)),
    ),
  );
  expect(laid).toEqual(["on screen", "turned to", "prepared"]);
});

test("the layouts used longest ago are forgotten", async () => {
  const { layouts, laid } = logged();
  for (const title of ["a", "b", "c", "d", "e", "f"]) {
    await layouts.lay(request(title));
  }
  await layouts.lay(request("a"));
  await layouts.lay(request("g"));
  laid.length = 0;
  await layouts.lay(request("a"));
  await layouts.lay(request("b"));
  expect(laid).toEqual(["b"]);
});

test("a score that fails is tried again, on a new worker", async () => {
  const { layouts, laid, workers } = logged();
  await expect(layouts.lay(request("broken"))).rejects.toThrow();
  await expect(layouts.lay(request("broken"))).rejects.toThrow();
  expect(laid).toEqual(["broken", "broken"]);
  expect(workers()).toBe(2);
});
