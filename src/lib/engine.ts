import { loadEngine } from "#viritura/engine";
import { Layouts } from "./layouts.js";

export function scoreEngine() {
  return loadEngine({ assetBaseUrl: "/score-engine/" });
}

export const layouts = new Layouts(async () =>
  (await scoreEngine()).createLayoutWorker(),
);
