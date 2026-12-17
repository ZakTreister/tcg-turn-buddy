import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { z } from "zod";
import express from "express";
import { rateLimit } from "express-rate-limit";
const id = z
  .string()
  .regex(/^[a-zA-Z0-9.-]{1,60}$/)
  .refine((v) => !v.includes("..") && v !== ".");
const lang = z.enum(["en", "fr", "es", "pt", "de", "he"]);
const name = z.string().trim().min(1).max(80);
const query = z.union([
  z
    .object({
      name: name.optional(),
      set: id.optional(),
      number: id.optional(),
      source: lang,
    })
    .strict()
    .refine((x) => x.name || x.set || x.number),
  z.object({ id, source: lang, target: lang }).strict(),
]);
const brief = z.object({ id, name, localId: name });
const effect = z.string().max(4000).optional();
const ability = z.object({ name, effect });
const detail = brief.extend({
  set: z.object({ id, name }),
  category: name,
  trainerType: name.optional(),
  stage: name.optional(),
  hp: z.number().optional(),
  illustrator: name.optional(),
  effect,
  abilities: z.array(ability).max(10).optional(),
  attacks: z
    .array(
      ability.extend({
        cost: z.array(name).optional(),
        damage: z.union([name, z.number()]).optional(),
      }),
    )
    .max(12)
    .optional(),
});
function subtype(type) {
  return /tool|outil|ausrüstung|herramienta|ferramenta/i.test(type)
    ? "tool"
    : /support|unterstützer|partidario|apoiador/i.test(type)
      ? "support"
      : /stad|estadio|estádio/i.test(type)
        ? "stadium"
        : /item|objet/i.test(type)
          ? "item"
          : null;
}
function rules(c) {
  return [
    c.effect,
    ...(c.abilities || []).map((a) => [a.name, a.effect].join(" ")),
    ...(c.attacks || []).map((a) =>
      [a.cost?.join("+"), a.name, a.damage, a.effect]
        .filter((x) => x != null)
        .join(" "),
    ),
  ]
    .filter(Boolean)
    .join("\n");
}
function matches(c, other) {
  const signature = (x) =>
    JSON.stringify([
      x.set.id,
      x.localId,
      x.hp,
      x.illustrator,
      x.attacks?.map((a) => [a.cost?.length, String(a.damage)]),
      x.abilities?.length,
      !!x.effect,
    ]);
  return (
    signature(c) === signature(other) &&
    String(rules(c).match(/\d+/g)) === String(rules(other).match(/\d+/g))
  );
}
async function json(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(6500),
    redirect: "error",
  });
  if (!response.ok) throw Error("upstream");
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 2000000) throw Error("size");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString());
}
export function api(env = process.env, request = json) {
  const db = new DatabaseSync(env.CACHE_PATH || "cards.sqlite");
  db.exec(
    "CREATE TABLE IF NOT EXISTS cache(k TEXT PRIMARY KEY,v TEXT,expires INTEGER); CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY,n INTEGER)",
  );
  const inflight = new Map();
  async function cached(key, fn) {
    const hit = db
      .prepare("SELECT v FROM cache WHERE k=? AND expires>?")
      .get(key, Date.now());
    if (hit) return JSON.parse(hit.v);
    if (!inflight.has(key))
      inflight.set(
        key,
        fn()
          .then((value) => {
            db.prepare("DELETE FROM cache WHERE expires<=?").run(Date.now());
            db.prepare("INSERT OR REPLACE INTO cache VALUES(?,?,?)").run(
              key,
              JSON.stringify(value),
              Date.now() + 86400000,
            );
            return value;
          })
          .finally(() => inflight.delete(key)),
      );
    return inflight.get(key);
  }
  const base = "https://api.tcgdex.net/v2/";
  function card(language, key) {
    return cached("tcgdex:v1:" + language + ":" + key, async () => {
      const data = detail.parse(
        await request(base + language + "/cards/" + key),
      );
      if (data.id !== key) throw Error("printing");
      return data;
    });
  }
  const router = express.Router();
  router.use(rateLimit({ windowMs: 60000, limit: 30 }));
  router.post("/cards", express.json({ limit: "2kb" }), async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (req.get("sec-fetch-site") === "cross-site") return res.sendStatus(403);
    const parsed = query.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    const q = parsed.data;
    try {
      if (!("id" in q)) {
        const params = new URLSearchParams();
        if (q.name) params.set("name", q.name);
        const normalize = (v) => v.replace(/^0+(?=\d)/, "").toLowerCase();
        const records = await request(
          base + q.source + (q.set ? "/sets/" + q.set : "/cards?" + params),
        );
        const list = z.array(brief).parse(q.set ? records.cards : records);
        const candidates = list
          .filter(
            (c) =>
              (!q.number || normalize(c.localId) === normalize(q.number)) &&
              (!q.set ||
                !q.name ||
                c.name.toLowerCase().includes(q.name.toLowerCase())),
          )
          .slice(0, 6);
        return res.json(
          await Promise.all(
            candidates.map(async (candidate) => {
              const info = await card(q.source, candidate.id).catch(() => null);
              return info
                ? {
                    ...candidate,
                    category: subtype(info.trainerType || info.category),
                    set: info.set.name,
                  }
                : candidate;
            }),
          ),
        );
      }
      const c = await card(q.source, q.id);
      const original = rules(c);
      let translation = null;
      if (original && q.target !== "he") {
        const other = await card(q.target, q.id).catch(() => null);
        if (other && rules(other) && matches(c, other))
          translation = {
            name: other.name,
            text: rules(other),
            machine: false,
          };
      }
      if (
        !translation &&
        original &&
        env.TRANSLATE_URL?.startsWith("https://") &&
        env.TRANSLATE_KEY &&
        Number(env.DAILY_LIMIT) > 0
      ) {
        const hash = createHash("sha256")
          .update(
            JSON.stringify([
              q.id,
              q.source,
              q.target,
              c.name,
              original,
              env.TRANSLATE_URL,
              env.MODEL_VERSION,
            ]),
          )
          .digest("hex");
        translation = await cached("tcgdex:libre:v1:" + hash, async () => {
          const day = new Date().toISOString().slice(0, 10);
          if (
            (db.prepare("SELECT n FROM usage WHERE day=?").get(day)?.n || 0) >=
            Number(env.DAILY_LIMIT)
          )
            throw Error("quota");
          db.prepare(
            "INSERT INTO usage VALUES(?,1) ON CONFLICT(day) DO UPDATE SET n=n+1",
          ).run(day);
          const data = await request(env.TRANSLATE_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              q: original,
              source: q.source,
              target: q.target,
              format: "text",
              api_key: env.TRANSLATE_KEY,
            }),
          });
          const text = z.string().min(1).max(12000).parse(data.translatedText);
          if (String(text.match(/\d+/g)) !== String(original.match(/\d+/g)))
            throw Error("numbers");
          return { text, machine: true };
        }).catch(() => null);
      }
      const type = c.trainerType || c.category;
      const category = subtype(type);
      res.json({
        id: c.id,
        name: c.name,
        set: c.set.name,
        type,
        category,
        original,
        translation,
        hasAttack: !!c.attacks?.length,
        hasAbility: !!c.abilities?.length,
      });
    } catch {
      res.sendStatus(502);
    }
  });
  router.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    res.sendStatus(err.status === 413 ? 413 : 400);
  });
  return router;
}
