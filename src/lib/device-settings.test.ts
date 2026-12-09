import { expect, test } from "vitest";
import { DeviceSettings } from "./device-settings.js";

function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  } as Storage;
}

test("settings for every piece and for one piece come back", () => {
  const storage = memoryStorage();
  new DeviceSettings(storage).setLevels("piece", {
    device: { staffSize: 10 },
    piece: { mode: "scroll" },
  });

  const settings = new DeviceSettings(storage);
  expect(settings.levels("piece")).toEqual({
    device: { staffSize: 10 },
    piece: { mode: "scroll" },
  });
  expect(settings.levels("other piece")).toEqual({
    device: { staffSize: 10 },
    piece: {},
  });
  expect(settings.view).toEqual({ staffSize: 10 });
});

test("settings for every piece apply to pieces with settings of their own", () => {
  const settings = new DeviceSettings(memoryStorage());
  settings.setLevels("piece", { device: {}, piece: { mode: "scroll" } });
  settings.setView({ staffSize: 8 });
  expect(settings.levels("piece")).toEqual({
    device: { staffSize: 8 },
    piece: { mode: "scroll" },
  });
});

test("clearing one piece's settings leaves the others", () => {
  const settings = new DeviceSettings(memoryStorage());
  settings.setLevels("piece", { device: {}, piece: { mode: "scroll" } });
  settings.setLevels("piece", { device: {}, piece: {} });
  settings.setLevels("other piece", { device: {}, piece: { staffSize: 8 } });
  expect(settings.levels("piece").piece).toEqual({});
  expect(settings.levels("other piece").piece).toEqual({ staffSize: 8 });
});
