import { expect, test } from "vitest";
import { Appearance } from "./appearance.svelte.js";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as Storage;
}

test("a device that hasn't chosen follows the system", () => {
  const system = { current: true };
  const appearance = new Appearance(memoryStorage(), system);

  expect(appearance.theme).toBe("system");
  expect(appearance.dark).toBe(true);
  system.current = false;
  expect(appearance.dark).toBe(false);
});

test("a hold keeps the system's light or dark until it's released", () => {
  const system = { current: false };
  const appearance = new Appearance(memoryStorage(), system);

  const release = appearance.hold();
  system.current = true;
  expect(appearance.dark).toBe(false);

  release();
  expect(appearance.dark).toBe(true);
});

test("choosing a theme applies straight away, even during a hold", () => {
  const system = { current: false };
  const appearance = new Appearance(memoryStorage(), system);
  appearance.hold();

  appearance.theme = "dark";
  expect(appearance.dark).toBe(true);

  system.current = true;
  appearance.theme = "system";
  expect(appearance.dark).toBe(true);
});

test("the choice is kept on the device", () => {
  const storage = memoryStorage();
  new Appearance(storage, { current: false }).theme = "dark";

  expect(new Appearance(storage, { current: false }).theme).toBe("dark");
});
