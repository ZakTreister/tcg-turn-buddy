import { test, expect, afterEach } from "vitest";
import { api } from "../api.js";
import express from "express";
let server;
afterEach(() => server.close());
const card = {
  name: "Test",
  id: "abc-1",
  localId: "1",
  category: "Trainer",
  trainerType: "Tool",
  set: { id: "abc", name: "Example" },
  effect: "Draw 2",
};
function setup(fn, env = {}) {
  server = express()
    .use(api({ CACHE_PATH: ":memory:", ...env }, fn))
    .listen(0);
  return (body) =>
    fetch("http://localhost:" + server.address().port + "/cards", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    });
}
const q = { id: card.id, source: "en", target: "fr" };
test("leading zero search", async () => {
  const post = setup(async () => [card]);
  expect(
    await (await post({ number: "001", source: "en" })).json(),
  ).toHaveLength(1);
});
test("localized text", async () => {
  const post = setup(async (url) =>
    url.includes("/fr/") ? { ...card, effect: "Piochez 2" } : card,
  );
  expect(await (await post(q)).json()).toMatchObject({
    category: "tool",
    translation: { text: "Piochez 2" },
  });
});
test("different printing rejected without key", async () => {
  const post = setup(async (url) =>
    url.includes("/fr/") ? { ...card, id: "abc-2" } : card,
  );
  expect((await (await post(q)).json()).translation).toBeNull();
});
test("paid cache", async () => {
  let calls = 0;
  const post = setup(
    async (url, init) => {
      if (init) {
        calls++;
        return { translatedText: "Piochez 2" };
      }
      if (url.includes("/fr/")) throw Error();
      return card;
    },
    {
      TRANSLATE_URL: "https://example.invalid",
      TRANSLATE_KEY: "fixture",
      DAILY_LIMIT: 3,
    },
  );
  for (let i = 0; i < 2; i++)
    expect((await (await post(q)).json()).translation.machine).toBe(true);
  expect(calls).toBe(1);
});
test("bounds, failures, quota", async () => {
  const post = setup(async () => {
    throw Error();
  });
  expect((await post({ ...q, id: "../" })).status).toBe(400);
  expect((await post({ name: "x".repeat(4000) })).status).toBe(413);
  expect((await post(q)).status).toBe(502);
  for (let i = 0; i < 27; i++) await post({});
  expect((await post(q)).status).toBe(429);
});
test("printing details enrich candidate badges", async () => {
  const post = setup(async (url) => (url.includes("?") ? [card] : card));
  expect(
    await (await post({ name: card.name, source: "en" })).json(),
  ).toMatchObject([{ category: "tool", set: "Example" }]);
});
test("different numbers prevent uncertain translations", async () => {
  const post = setup(async (url) =>
    url.includes("/fr/") ? { ...card, effect: "Piochez 3" } : card,
  );
  expect((await (await post(q)).json()).translation).toBeNull();
});
