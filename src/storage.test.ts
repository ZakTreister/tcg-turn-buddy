import { test, expect, vi } from "vitest";
import { decode, persist, awake } from "./storage";
import { fresh } from "./game";
import { defaults, langs } from "./settings";
import messages from "./messages.json";
test("messages complete", () => {
  for (const row of Object.values(messages)) {
    expect(row.length).toBe(langs.length);
    expect(row.every(Boolean)).toBe(true);
  }
});
test("legacy preferences and invalid JSON", () => {
  const game = fresh("test", 1);
  const raw = JSON.stringify({ version: 0, game, settings: { lang: "fr" } });
  expect(decode(raw).settings.mode).toBe("strict");
  expect(() => decode("bad")).toThrow();
  expect(() =>
    decode(
      JSON.stringify({
        version: 1,
        game: { ...game, now: { ...game.now, prize: -1 } },
        settings: defaults(),
      }),
    ),
  ).toThrow();
});
test("no stale tab overwrite", () => {
  vi.stubGlobal("localStorage", { getItem: () => "changed" });
  expect(() => persist(fresh("x", 1), defaults(), null)).toThrow("tab");
  vi.unstubAllGlobals();
});
test("no wake lock support", () => expect(awake(true)).toBeUndefined());
