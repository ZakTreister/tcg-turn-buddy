import { z } from "zod";
export const moves = [
  "draw",
  "energy",
  "retreat",
  "item",
  "support",
  "tool",
  "stadium",
  "bench",
  "evolve",
  "ability",
  "attack",
  "pass",
] as const;
export type Move = (typeof moves)[number];
export const once: Move[] = ["draw", "energy", "retreat", "support", "stadium"];
export const steps = [
  "shuffle",
  "seven",
  "active",
  "bench",
  "six",
  "resolve",
] as const;
type Step = (typeof steps)[number];
const num = z.int().nonnegative().max(999999);
const frame = z
  .object({
    phase: z.enum(["setup", "turn", "wait", "finished"]),
    first: z.enum(["me", "them"]).nullable(),
    turn: num,
    completed: num,
    flags: z.array(z.enum(steps)).max(6),
    me: num,
    them: num,
    counts: z.record(z.enum(moves), num),
    exceptions: z.array(z.enum(moves)).max(100),
    prize: num.max(6),
    boundary: z.enum(["before", "waiting", "after"]),
    ended: z.enum(["attack", "pass"]).nullable(),
  })
  .refine((s) => {
    if (
      new Set(s.flags).size !== s.flags.length ||
      once.some((k) => s.counts[k] > 1) ||
      s.counts.attack ||
      s.counts.pass
    )
      return false;
    if (s.phase === "setup")
      return s.turn === 0 && s.completed === 0 && s.prize === 6;
    if (!s.first) return false;
    if (s.phase === "wait")
      return (
        s.turn === s.completed &&
        (s.turn > 0 || (s.first === "them" && s.boundary !== "before"))
      );
    return s.phase === "finished" || s.turn === s.completed + 1;
  });
type Frame = z.infer<typeof frame>;
export const schema = z
  .object({
    version: z.literal(1),
    id: z.string().min(1),
    rev: num,
    updated: z.int().nonnegative(),
    now: frame,
    history: z.array(frame).max(50),
    prior: frame.nullable(),
    resume: frame.nullable(),
  })
  .refine(
    (g) =>
      (g.now.phase === "finished") === !!g.resume &&
      (!g.resume || g.resume.phase === "wait" || g.resume.phase === "turn") &&
      (!g.prior || (g.prior.phase === "turn" && g.prior.turn === g.now.turn)),
  );
export type Game = z.infer<typeof schema>;
const empty = () =>
  Object.fromEntries(moves.map((k) => [k, 0])) as Record<Move, number>;
export function fresh(id: string, time: number): Game {
  return {
    id,
    version: 1,
    rev: 0,
    updated: time,
    history: [],
    prior: null,
    resume: null,
    now: {
      phase: "setup",
      turn: 0,
      completed: 0,
      flags: [],
      first: null,
      me: 0,
      them: 0,
      counts: empty(),
      exceptions: [],
      prize: 6,
      boundary: "waiting",
      ended: null,
    },
  };
}
export function ready(s: Frame) {
  return s.first && steps.every((k) => k === "bench" || s.flags.includes(k));
}
export function reason(s: Frame, k: Move) {
  if (
    k === "draw" &&
    s.counts.draw &&
    moves.some((m) => m !== "draw" && s.counts[m])
  )
    return "dependent";
  if (k !== "draw" && !s.counts.draw) return "required";
  if (
    s.turn === 1 &&
    (k === "evolve" ||
      (s.first === "me" && (k === "support" || k === "attack")))
  )
    return "opening";
}
export type Event =
  | { type: "flag"; key: Step }
  | { type: "first"; who: "me" | "them" }
  | { type: "mull"; who: "me" | "them"; delta: 1 | -1 }
  | { type: "move"; key: Move; exception?: boolean; confirmed?: boolean }
  | { type: "prize"; delta: 1 | -1 }
  | { type: "start"; confirmed?: boolean }
  | { type: "next" | "finish" | "resume" | "undo" | "restore" };
export function transition(
  g: Game,
  e: Event,
  mode: "strict" | "flex",
  time: number,
  rev: number,
): Game {
  if (rev !== g.rev) return g;
  const old = g.now,
    s = structuredClone(old);
  const result: Game = {
    ...g,
    now: s,
    rev: rev + 1,
    updated: time,
    history: [...g.history, old].slice(-50),
  };
  const setup = s.phase === "setup";
  if (s.phase === "finished" && e.type !== "resume") return g;
  switch (e.type) {
    case "flag":
      if (!setup) return g;
      s.flags = s.flags.includes(e.key)
        ? s.flags.filter((x) => x !== e.key)
        : [...s.flags, e.key];
      break;
    case "first":
      if (!setup) return g;
      s.first = e.who;
      break;
    case "mull":
      if (!setup || s[e.who] + e.delta < 0) return g;
      s[e.who] += e.delta;
      s.flags = s.flags.filter(
        (k) =>
          k !== "resolve" &&
          (e.who === "them" || e.delta < 0 || k === "shuffle"),
      );
      break;
    case "start":
      if (
        !setup ||
        !s.first ||
        (!ready(s) && !(mode === "flex" && e.confirmed))
      )
        return g;
      s.phase = s.first === "me" ? "turn" : "wait";
      s.turn = s.phase === "turn" ? 1 : 0;
      result.history = [];
      break;
    case "move": {
      if (s.phase !== "turn") return g;
      const k = e.key,
        block = reason(s, k);
      if (!e.exception && once.includes(k) && s.counts[k]) {
        if (block === "dependent") return g;
        s.counts[k] = 0;
        break;
      }
      if (block && !e.exception && !(mode === "flex" && e.confirmed)) return g;
      if (e.exception) s.exceptions.push(k);
      else s.counts[k]++;
      if (k === "attack" || k === "pass") {
        result.prior = old;
        s.phase = "wait";
        s.completed++;
        s.boundary = "before";
        s.ended = k;
        s.counts = empty();
      }
      break;
    }
    case "next":
      if (s.phase !== "wait") return g;
      if (s.boundary === "after") {
        s.phase = "turn";
        s.turn = s.completed + 1;
        s.ended = null;
        s.boundary = "waiting";
        s.exceptions = [];
        result.prior = null;
        result.history = [];
      } else s.boundary = s.boundary === "before" ? "waiting" : "after";
      break;
    case "restore":
      if (s.phase !== "wait" || g.prior?.phase !== "turn") return g;
      result.now = g.prior;
      result.prior = null;
      result.history = g.history.filter((f) => f.phase === "turn").slice(0, -1);
      break;
    case "undo": {
      const last = g.history.at(-1);
      if (!last || last.phase !== s.phase) return g;
      result.now = last;
      result.history = g.history.slice(0, -1);
      break;
    }
    case "prize":
      if (setup) return g;
      s.prize += e.delta;
      break;
    case "finish":
      if (setup) return g;
      result.resume = old;
      s.phase = "finished";
      result.history = g.history;
      break;
    case "resume":
      if (!g.resume || s.phase !== "finished") return g;
      result.now = g.resume;
      result.resume = null;
      result.history = g.history;
      break;
    default:
      return g;
  }
  return schema.safeParse(result).success ? result : g;
}
