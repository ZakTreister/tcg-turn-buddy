import { load, persist, awake } from "./storage";
import { createRoot } from "react-dom/client";
import {
  useState,
  useRef,
  useEffect,
  lazy,
  Suspense,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Settings as Gear,
  Undo2,
  Dices,
  CircleHelp,
  Trophy,
  Shuffle,
  Layers,
  Shield,
  Users,
  Gift,
  RefreshCw,
  CheckCircle2,
  Circle,
  ArrowRight,
  ScanLine,
  Coins,
  Minus,
  Plus,
  X,
  Check,
  Lock,
  TriangleAlert,
  Zap,
  LogOut,
  FlaskConical,
  UserRound,
  Wrench,
  Landmark,
  ChevronsUp,
  Sparkles,
  Swords,
  FastForward,
  Skull,
  Flame,
  Moon,
  Activity,
  Clock,
  Flag,
} from "lucide-react";
import {
  fresh,
  transition,
  reason,
  ready,
  moves,
  once,
  steps,
  type Move,
  type Event,
} from "./game";
import { translate, Settings, type Key } from "./settings";
import "./style.css";
const Scanner = lazy(() => import("./Scanner"));
const icons = {
  shuffle: Shuffle,
  seven: Layers,
  active: Shield,
  bench: Users,
  six: Gift,
  resolve: RefreshCw,
  draw: Layers,
  energy: Zap,
  retreat: LogOut,
  item: FlaskConical,
  support: UserRound,
  tool: Wrench,
  stadium: Landmark,
  evolve: ChevronsUp,
  ability: Sparkles,
  attack: Swords,
  pass: FastForward,
};
const colors = {
  shuffle: "#77adff",
  seven: "#b69aff",
  active: "#ff8682",
  bench: "#61deff",
  six: "#ffda45",
  resolve: "#5aebbc",
  energy: "#ffda45",
  evolve: "#5aebbc",
  ability: "#fa8ae6",
};
const tone = (k: string) =>
  ({
    "--tone": colors[k as keyof typeof colors] || "currentColor",
  }) as CSSProperties;
export const trainer = {
  item: "Item",
  support: "Supporter",
  tool: "Pokémon Tool",
  stadium: "Stadium",
};
const helpKey = (k: Move) => ("h" + k) as Key;
function random(n: number) {
  if (!globalThis.crypto?.getRandomValues) return Math.floor(Math.random() * n);
  const b = new Uint8Array(1);
  do {
    crypto.getRandomValues(b);
  } while (b[0] >= 256 - (256 % n));
  return b[0] % n;
}
function Sheet({
  closeLabel,
  title,
  close,
  children,
}: {
  title: string;
  closeLabel: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} aria-labelledby="sheet" onCancel={close}>
      <div className="stack">
        <section>
          <h2 id="sheet">{title}</h2>
          <button className="plain" aria-label={closeLabel} onClick={close}>
            <X />
          </button>
        </section>
        {children}
      </div>
    </dialog>
  );
}
function App() {
  const [initial] = useState(load);
  const [p, set] = useState(initial.settings);
  const [g, save] = useState(initial.game);
  const raw = useRef(initial.raw);
  const [failure, fail] = useState(initial.failed);
  useEffect(() => {
    try {
      raw.current = persist(g, p, raw.current);
    } catch {
      fail(true);
    }
  }, [g, p]);
  useEffect(() => {
    function other(e: StorageEvent) {
      if (!e.key || e.key === "turn-buddy") fail(true);
    }
    window.addEventListener("storage", other);
    return () => window.removeEventListener("storage", other);
  }, []);
  useEffect(
    () => awake(p.wake && g.now.phase !== "finished"),
    [p.wake, g.now.phase],
  );
  const [panel, open] = useState<Key | null>(null);
  useEffect(() => {
    if (!panel) return;
    function back() {
      open(null);
    }
    history.pushState({ sheet: true }, "");
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      if (history.state?.sheet) history.back();
    };
  }, [!!panel]);
  const [result, roll] = useState("");
  const [action, inspect] = useState<Move>("draw");
  const [update, available] = useState(false);
  useEffect(() => {
    if (panel === "settings")
      navigator.serviceWorker
        ?.getRegistration()
        .then((r) => available(!!r?.waiting))
        .catch(() => {});
  }, [panel]);
  const [system, change] = useState(
    matchMedia("(prefers-color-scheme: light)").matches,
  );
  const timer = useRef(0),
    held = useRef(false),
    origin = useRef([0, 0]);
  const t = translate(p.lang),
    s = g.now,
    setup = s.phase === "setup",
    wait = s.phase === "wait",
    finished = s.phase === "finished";
  const close = () => open(null);
  useEffect(() => {
    document.documentElement.lang = p.lang;
    document.documentElement.dir = p.lang === "he" ? "rtl" : "ltr";
  }, [p.lang]);
  useEffect(() => {
    const m = matchMedia("(prefers-color-scheme: light)");
    m.onchange = () => change(m.matches);
    return () => {
      m.onchange = null;
    };
  }, []);
  function send(e: Event) {
    const next = transition(g, e, p.mode, Date.now(), g.rev);
    if (next === g) return;
    save((old) => (old === g ? next : old));
    if (p.buzz && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      navigator.vibrate?.(12);
    if (next.now.prize === 0 && e.type === "prize") open("finish");
    else if (panel === "finish" && e.type === "prize") open("prize");
  }
  function act(k: Move, info = false) {
    if (
      info ||
      (reason(s, k) && !(once.includes(k) && s.counts[k] && k !== "draw"))
    ) {
      inspect(k);
      open(k);
    } else send({ type: "move", key: k });
  }
  function tile(k: Move) {
    const Icon = icons[k],
      n = s.counts[k],
      used = n > 0 && once.includes(k),
      block = used ? null : reason(s, k),
      type = trainer[k as keyof typeof trainer],
      warn = block && p.mode === "flex";
    return (
      <button
        key={k}
        data-action={k}
        style={tone(k)}
        data-type={type}
        className={[
          "tile",
          k,
          type ? "trainer" : "",
          k === "draw" || k === "ability" ? "wide" : "",
          used
            ? "used"
            : block
              ? warn
                ? "warn"
                : "blocked"
              : k === "draw"
                ? "primary"
                : "",
        ].join(" ")}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          origin.current = [e.clientX, e.clientY];
          held.current = false;
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => {
            held.current = true;
            act(k, true);
          }, 510);
        }}
        onPointerMove={(e) => {
          if (
            Math.hypot(
              e.clientX - origin.current[0],
              e.clientY - origin.current[1],
            ) > 9
          )
            clearTimeout(timer.current);
        }}
        onPointerCancel={() => {
          held.current = false;
          clearTimeout(timer.current);
        }}
        onPointerLeave={() => clearTimeout(timer.current)}
        onPointerUp={() => clearTimeout(timer.current)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          if (!held.current || e.detail === 0) act(k);
          held.current = false;
        }}
      >
        <Icon />
        <span>
          {t(k)}
          {(used || block) && <small>{t(used ? "used" : block!)}</small>}
        </span>
        {used ? (
          <Check className="status" />
        ) : block ? (
          warn ? (
            <TriangleAlert className="status" />
          ) : (
            <Lock className="status" />
          )
        ) : n > 0 ? (
          <b>{n}</b>
        ) : null}
      </button>
    );
  }
  const scan = (
    <button className="wide" onClick={() => open("scan")}>
      <ScanLine />
      {t("scan")}
    </button>
  );
  const progress =
    s.flags.filter((k) => k !== "bench").length + Number(!!s.first);
  const toggle = (k: Key, Icon: typeof Gear, onClick = () => open(k)) => (
    <button aria-label={t(k)} className="plain" onClick={onClick}>
      <Icon />
    </button>
  );
  function counter(k: "prize" | "me" | "them") {
    const adjust = (delta: 1 | -1) =>
      send(
        k === "prize"
          ? { type: "prize", delta }
          : { type: "mull", who: k, delta },
      );
    return (
      <section>
        <strong>{t(k)}</strong>
        <div className="line">
          <button aria-label={t(k) + " −"} onClick={() => adjust(-1)}>
            <Minus />
          </button>
          <b aria-live="polite">{s[k]}</b>
          <button aria-label={t(k) + " +"} onClick={() => adjust(1)}>
            <Plus />
          </button>
        </div>
      </section>
    );
  }
  const reset = (
    <button onClick={() => open("newGame")}>
      <RefreshCw />
      {t("newGame")}
    </button>
  );
  const check = wait && s.boundary !== "waiting";
  const confirm = (fn: () => void, label: Key = "confirm") => (
    <button
      className="primary"
      onClick={() => {
        close();
        fn();
      }}
    >
      {t(label)}
    </button>
  );
  return (
    <main
      className={
        (p.theme === "light" || (p.theme === "system" && system)
          ? "light "
          : "") + (wait ? "wait" : "")
      }
    >
      {failure && <p role="alert">{t("storage")}</p>}
      <header>
        <img
          className="logo"
          src={import.meta.env.BASE_URL + "mark.svg"}
          alt=""
        />
        <strong dir="ltr">
          <b>TCG</b> Turn
          <br />
          Buddy
        </strong>
        {!setup && (
          <button
            aria-label={t("prize") + " " + s.prize}
            onClick={() => open("prize")}
          >
            <Trophy color="var(--hi)" />
            {s.prize}
          </button>
        )}
        {!finished &&
          toggle("undo", Undo2, () =>
            wait && g.prior ? open("rollback") : send({ type: "undo" }),
          )}
        {toggle("tools", Dices, () => {
          roll("");
          open("tools");
        })}
        {toggle("help", CircleHelp)}
        {toggle("settings", Gear)}
      </header>
      <section>
        <h1 aria-live="polite">
          {t(s.phase)} {s.phase === "turn" && <bdi>#{s.turn}</bdi>}
        </h1>
        {setup ? (
          <bdi className="muted">{progress} / 6</bdi>
        ) : (
          !finished && <small>{t(p.mode)}</small>
        )}
      </section>
      {setup && (
        <>
          <div className="progress">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} className={i < progress ? "on" : ""} />
            ))}
          </div>
          <div className="grid setup">
            {steps.map((k) => {
              const Icon = icons[k],
                done = s.flags.includes(k),
                Status = done ? CheckCircle2 : Circle;
              const hint =
                k === "active" || k === "six"
                  ? "down"
                  : k === "bench"
                    ? "optional"
                    : k === "resolve"
                      ? "bonus"
                      : null;
              return (
                <div key={k} style={{ display: "contents" }}>
                  <button
                    data-action={k}
                    className={"row " + (done ? "done" : "")}
                    aria-pressed={done}
                    style={tone(k)}
                    onClick={() => send({ type: "flag", key: k })}
                  >
                    <i className="well">
                      <Icon />
                    </i>
                    <span>
                      {t(k)}
                      {hint && <small>{t(hint)}</small>}
                    </span>
                    <Status className="ring" />
                  </button>
                  {k === "shuffle" && (
                    <div className="row choice">
                      <i className="well" style={tone("six")}>
                        <Flag />
                      </i>
                      <span>{t("first")}</span>
                      {(["me", "them"] as const).map((who) => (
                        <button
                          key={who}
                          aria-pressed={s.first === who}
                          className={s.first === who ? "selected" : ""}
                          onClick={() => send({ type: "first", who })}
                        >
                          {t(who)}
                        </button>
                      ))}
                    </div>
                  )}
                  {k === "seven" && (
                    <button className="secondary" onClick={() => open("mull")}>
                      <RefreshCw />
                      {t("mull")}
                      {s.me + s.them > 0 && (
                        <bdi>
                          {s.me} / {s.them}
                        </bdi>
                      )}
                    </button>
                  )}
                </div>
              );
            })}
            <button
              className="primary"
              onClick={() =>
                ready(s) ? send({ type: "start" }) : open("need")
              }
            >
              {t("start")}
              <ArrowRight />
            </button>
          </div>
        </>
      )}
      {s.phase === "turn" && (
        <div className="grid">
          {moves.slice(0, -2).map(tile)}
          {scan}
          {tile("attack")}
          {tile("pass")}
        </div>
      )}
      {wait && (
        <>
          <div className="notes">
            <h2>{t(s.boundary)}</h2>
            {check ? (
              <>
                <strong>{t("both")}</strong>
                {(
                  [
                    ["poison", Skull],
                    ["burn", Flame],
                    ["sleep", Moon],
                    ["para", Activity],
                  ] as const
                ).map(([k, I]) => (
                  <div key={k} className="line">
                    <I />
                    {t(k)}
                  </div>
                ))}
                <p>{t("ko")}</p>
              </>
            ) : (
              <>
                <Clock
                  style={{ width: "100%", height: "15dvh", color: "var(--hi)" }}
                />
                <p>{t("after")}</p>
              </>
            )}
          </div>
          {scan}
          <button
            className="primary wide"
            onClick={() => send({ type: "next" })}
          >
            {t(check ? "next" : "begin")}
            <ArrowRight />
          </button>
        </>
      )}
      {finished && (
        <div className="notes">
          <Trophy />
          <h2>
            {t("turn")} {s.turn}
          </h2>
          <p>
            {t("prize")} {s.prize}
          </p>
          <button onClick={() => send({ type: "resume" })}>
            {t("resume")}
          </button>
          {reset}
        </div>
      )}
      {panel && (
        <Sheet
          closeLabel={t("close")}
          key={panel}
          title={t(panel)}
          close={close}
        >
          {panel === "settings" && (
            <>
              {update && <p>{t("update")}</p>}
              <Settings p={p} set={set} t={t} />
              <a
                href={import.meta.env.BASE_URL + p.lang + "/privacy/"}
                target="_blank"
                rel="noreferrer"
              >
                {t("policy")}
              </a>
              {!setup && !finished && (
                <button onClick={() => open("finish")}>{t("finish")}</button>
              )}
              {reset}
            </>
          )}
          {panel === "newGame" &&
            confirm(() => save(fresh(crypto.randomUUID(), Date.now())))}
          {panel === "finish" && (
            <>
              {counter("prize")}
              {confirm(() => send({ type: "finish" }))}
            </>
          )}
          {panel === "prize" && counter("prize")}
          {panel === "rollback" && (
            <>
              {confirm(() => send({ type: "restore" }))}
              {g.history.at(-1)?.phase === "wait" && (
                <button
                  onClick={() => {
                    send({ type: "undo" });
                    close();
                  }}
                >
                  {t("undo")} · {t("wait")}
                </button>
              )}
            </>
          )}
          {panel === "need" &&
            p.mode === "flex" &&
            s.first &&
            confirm(() => send({ type: "start", confirmed: true }))}
          {panel === "tools" && (
            <>
              <button onClick={() => roll(t(random(2) ? "heads" : "tails"))}>
                <Coins />
                {t("coin")}
              </button>
              <button onClick={() => roll(String(random(6) + 1))}>
                <Dices />
                {t("dice")}
              </button>
              <h2 role="status">{result}</h2>
            </>
          )}
          {panel === "mull" && (
            <>
              <p>{t("redraw")}</p>
              {counter("me")}
              {counter("them")}
              <p>{t("extra")}</p>
              <b>
                {t(s.me > s.them ? "them" : "me")} +{Math.abs(s.them - s.me)}
              </b>
            </>
          )}
          {panel === "help" && (
            <>
              <p>{t("intro")}</p>
              <p>{t("gesture")}</p>
              <p>{t("legacy")}</p>
              {moves.map((k) => (
                <button
                  key={k}
                  className={
                    trainer[k as keyof typeof trainer] ? "badge " + k : ""
                  }
                  onClick={() => act(k, true)}
                >
                  {t(k)}
                </button>
              ))}
              <p>{t("privacy")}</p>
            </>
          )}
          {panel === action && (
            <>
              {trainer[action as keyof typeof trainer] && (
                <div className={"badge " + action}>
                  {trainer[action as keyof typeof trainer]}
                </div>
              )}
              <p>{t(helpKey(action))}</p>
              {s.phase === "turn" && (
                <>
                  {reason(s, action) && <b>{t(reason(s, action)!)}</b>}
                  {reason(s, action) !== "dependent" && (
                    <>
                      <p>{t("warning")}</p>
                      {p.mode === "flex" &&
                        reason(s, action) &&
                        confirm(() =>
                          send({ type: "move", key: action, confirmed: true }),
                        )}
                      {confirm(
                        () =>
                          send({ type: "move", key: action, exception: true }),
                        "override",
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {panel === "scan" && (
            <Suspense fallback="…">
              <Scanner t={t} target={p.target} />
            </Suspense>
          )}
        </Sheet>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
