import { test, expect, beforeEach } from "vitest";
import {
  fresh,
  transition,
  schema,
  steps,
  once,
  type Move,
  type Event,
} from "./game";
let g = fresh("x", 1);
beforeEach(() => {
  g = fresh("x", 1);
});
function send(e: Event, flex = false) {
  g = transition(g, e, flex ? "flex" : "strict", 2, g.rev);
  return g.now;
}
function start(who: "me" | "them" = "me") {
  send({ type: "first", who });
  for (const key of steps) if (key !== "bench") send({ type: "flag", key });
  return send({ type: "start" });
}
const move = (key: Move) => send({ type: "move", key });
const next = () => send({ type: "next" });
test("setup", () => {
  expect(send({ type: "start", confirmed: true }, true).phase).toBe("setup");
  expect(start().turn).toBe(1);
});
test("mulligans", () => {
  send({ type: "flag", key: "seven" });
  send({ type: "mull", who: "them", delta: 1 });
  expect(g.now.flags).toContain("seven");
  expect(send({ type: "mull", who: "me", delta: 1 }).flags).toEqual([]);
});
test("ordering and overrides", () => {
  start();
  expect(move("item").counts.item).toBe(0);
  send({ type: "move", key: "energy", exception: true });
  expect(g.now.counts.energy).toBe(0);
  expect(g.now.exceptions).toEqual(["energy"]);
  expect(
    send({ type: "move", key: "item", confirmed: true }, true).counts.item,
  ).toBe(1);
});
test("opening", () => {
  start();
  move("draw");
  move("support");
  move("evolve");
  move("attack");
  expect(g.now.phase).toBe("turn");
  expect(g.now.counts.support + g.now.counts.evolve).toBe(0);
});
test("second", () => {
  expect(start("them").boundary).toBe("waiting");
  expect(next().boundary).toBe("after");
  expect(next().turn).toBe(1);
  move("draw");
  expect(move("evolve").counts.evolve).toBe(0);
  expect(move("support").counts.support).toBe(1);
  expect(move("attack").phase).toBe("wait");
});
test.each(once)("toggle %s", (k) => {
  start("them");
  next();
  next();
  if (k !== "draw") move("draw");
  expect(move(k).counts[k]).toBe(1);
  expect(move(k).counts[k]).toBe(0);
});
test.each<Move>(["item", "bench", "ability", "tool", "evolve"])(
  "count %s",
  (k) => {
    start();
    move("draw");
    move("pass");
    next();
    next();
    next();
    move("draw");
    move(k);
    expect(move(k).counts[k]).toBe(2);
    expect(send({ type: "undo" }).counts[k]).toBe(1);
    expect(move("draw").counts.draw).toBe(1);
  },
);
test("restore boundaries", () => {
  start();
  move("draw");
  move("item");
  expect(move("pass").boundary).toBe("before");
  send({ type: "prize", delta: -1 });
  expect(send({ type: "restore" }).prize).toBe(6);
  expect(g.now.counts.item).toBe(1);
  move("pass");
  expect(next().boundary).toBe("waiting");
  expect(next().boundary).toBe("after");
  expect(next().turn).toBe(2);
  expect(send({ type: "restore" }).counts.item).toBe(0);
});
test("prizes and resume", () => {
  start();
  expect(send({ type: "prize", delta: 1 }).prize).toBe(6);
  for (let i = 0; i < 7; i++) send({ type: "prize", delta: -1 });
  expect(g.now.prize).toBe(0);
  send({ type: "finish" });
  expect(send({ type: "resume" }).phase).toBe("turn");
});
test("stale and hydration", () => {
  start();
  expect(transition(g, { type: "move", key: "draw" }, "strict", 3, 0)).toBe(g);
  expect(schema.parse(JSON.parse(JSON.stringify(g)))).toEqual(g);
  expect(schema.safeParse({ ...g, version: 2 }).success).toBe(false);
});
