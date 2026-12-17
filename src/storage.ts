import { schema, fresh, type Game } from "./game";
import { prefs, defaults, type Prefs } from "./settings";
const key = "turn-buddy";
export function decode(raw: string) {
  const value = JSON.parse(raw);
  if (value.version !== 1 && value.version !== 0) throw Error("version");
  return {
    game: schema.parse(value.game),
    settings: prefs.parse(
      value.version === 0
        ? { ...defaults(), ...value.settings }
        : value.settings,
    ),
  };
}
export function load() {
  let raw = null,
    failed = false;
  try {
    raw = localStorage.getItem(key);
    if (raw) return { ...decode(raw), raw, failed };
  } catch {
    failed = true;
  }
  return {
    game: fresh(crypto.randomUUID(), Date.now()),
    settings: defaults(),
    raw,
    failed,
  };
}
export function persist(game: Game, settings: Prefs, previous: string | null) {
  if (localStorage.getItem(key) !== previous) throw Error("tab");
  const raw = JSON.stringify({ version: 1, game, settings });
  localStorage.setItem(key, raw);
  return raw;
}
export function awake(enabled: boolean) {
  if (!enabled || !navigator.wakeLock) return;
  let lock: WakeLockSentinel | undefined,
    done = false;
  async function acquire() {
    if (document.hidden || done || (lock && !lock.released)) return;
    try {
      const value = await navigator.wakeLock.request("screen");
      if (done || document.hidden) await value.release();
      else lock = value;
    } catch {
      /* optional */
    }
  }
  acquire();
  document.addEventListener("visibilitychange", acquire);
  return () => {
    done = true;
    document.removeEventListener("visibilitychange", acquire);
    lock?.release().catch(() => {});
  };
}
