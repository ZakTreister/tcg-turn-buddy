import { useEffect, useRef, useState } from "react";
import { langs, names, type T, type Prefs, type Key } from "./settings";
import type { Worker } from "tesseract.js";
import { Camera, Search } from "lucide-react";
interface Brief {
  id: string;
  name: string;
  localId: string;
  category?: Card["category"];
  set?: string;
}
interface Card {
  hasAttack?: boolean;
  hasAbility?: boolean;
  id: string;
  name: string;
  type: string;
  set: string;
  category: "item" | "tool" | "support" | "stadium" | null;
  original: string;
  translation: null | { text: string; name?: string; machine: boolean };
}
export default function Scanner({
  t,
  target,
}: {
  t: T;
  target: Prefs["target"];
}) {
  const video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    worker = useRef<Worker | null>(null),
    generation = useRef(0);
  const [live, show] = useState(false),
    [busy, wait] = useState(false),
    [message, say] = useState<Key | null>(null);
  const [fields, set] = useState({ name: "", number: "", set: "" }),
    [source, language] = useState("en");
  const [list, offer] = useState<Brief[]>([]),
    [card, view] = useState<Card | null>(null);
  function stop() {
    if (video.current) video.current.srcObject = null;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    show(false);
  }
  useEffect(() => {
    function cleanup() {
      generation.current++;
      stop();
      worker.current?.terminate();
      worker.current = null;
      wait(false);
    }
    function hide() {
      if (document.hidden) cleanup();
    }
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", cleanup);
    return () => {
      cleanup();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", cleanup);
    };
  }, []);
  async function camera() {
    stop();
    say(null);
    const seq = ++generation.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
      });
      if (seq !== generation.current || !video.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      video.current.srcObject = media;
      show(true);
      await video.current.play();
    } catch {
      stop();
      say("error");
    }
  }
  function clear() {
    offer([]);
    view(null);
    say(null);
  }
  async function read(file?: File) {
    const seq = ++generation.current;
    clear();
    wait(true);
    try {
      if (
        file &&
        (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10000000)
      )
        throw Error();
      const pic = file ? await createImageBitmap(file) : video.current!;
      const w = pic instanceof HTMLVideoElement ? pic.videoWidth : pic.width,
        h = pic instanceof HTMLVideoElement ? pic.videoHeight : pic.height;
      const cropW = file ? w : Math.min(w, (h * 5) / 7),
        cropH = file ? h : Math.min(h, (w * 7) / 5);
      const canvas = document.createElement("canvas"),
        scale = Math.min(1, 1500 / Math.max(cropW, cropH));
      canvas.width = cropW * scale;
      canvas.height = cropH * scale;
      canvas
        .getContext("2d")!
        .drawImage(
          pic,
          (w - cropW) / 2,
          (h - cropH) / 2,
          cropW,
          cropH,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      if (pic instanceof ImageBitmap) pic.close();
      stop();
      const { createWorker } = await import("tesseract.js");
      const local = location.origin + "/ocr";
      if (generation.current !== seq) return;
      const pending = createWorker(
        ["eng", "heb", "spa", "fra", "deu", "por"][
          langs.findIndex((l) => l.startsWith(source))
        ],
        1,
        {
          workerPath: local + "/worker.min.js",
          corePath: local,
          langPath: local,
          cacheMethod: "none",
          errorHandler: () => say("error"),
        },
      );
      const engine = await Promise.race([
        pending,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(Error()), 25000),
        ),
      ]).catch((error) => {
        pending.then((w) => w.terminate()).catch(() => {});
        throw error;
      });
      if (generation.current !== seq) {
        engine.terminate();
        return;
      }
      worker.current = engine;
      const { data } = await engine.recognize(canvas);
      const name =
        data.text
          .split("\n")
          .find((l) => /\p{L}{3}/u.test(l))
          ?.replace(/\s*\d+.*$/, "")
          .trim()
          .slice(0, 80) || "";
      const number =
        data.text.match(/([a-z]*\d+[a-z]?)\s*\/\s*\d+/i)?.[1] || "";
      set({ name, number, set: "" });
      if (data.confidence < 50 || !name) say("error");
    } catch {
      say("error");
    } finally {
      if (seq === generation.current) {
        worker.current?.terminate();
        worker.current = null;
        stop();
        wait(false);
      }
    }
  }
  async function search(id?: string) {
    stop();
    wait(true);
    say(null);
    view(null);
    try {
      const body = id
        ? { id, target: target.slice(0, 2), source }
        : {
            source,
            ...Object.fromEntries(
              Object.entries(fields).filter(([, v]) => v.trim()),
            ),
          };
      const r = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(22000),
      });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (id) view(data);
      else {
        offer(data);
        say(data.length ? "choose" : "none");
      }
    } catch {
      say("unavailable");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <small>{t("notice")}</small>
      <small>{t("searchHint")}</small>
      <label>
        {t("lang")}
        <select
          value={source}
          disabled={busy}
          onChange={(e) => {
            language(e.target.value);
            clear();
          }}
        >
          {langs.map((l, i) => (
            <option key={l} value={l.slice(0, 2)}>
              {names[i]}
            </option>
          ))}
        </select>
      </label>
      <video hidden={!live} ref={video} muted playsInline />
      {live ? (
        <div className="group">
          <button onClick={() => read()}>{t("capture")}</button>
          <button onClick={stop}>{t("close")}</button>
        </div>
      ) : (
        <button disabled={busy} onClick={camera}>
          <Camera />
          {t("camera")}
        </button>
      )}
      <label>
        {t("photo")}
        <input
          disabled={busy}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) read(f);
            e.target.value = "";
          }}
        />
      </label>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        {(["name", "set", "number"] as const).map((k) => (
          <label key={k}>
            {t(k)}
            <input
              dir="auto"
              maxLength={k === "name" ? 80 : 30}
              value={fields[k]}
              disabled={busy}
              onChange={(e) => {
                clear();
                set({ ...fields, [k]: e.target.value });
              }}
            />
          </label>
        ))}
        <button
          className="primary"
          disabled={busy || !Object.values(fields).some((x) => x.trim())}
        >
          <Search />
          {t("search")}
        </button>
      </form>
      <div role="status">{busy ? t("loading") : message ? t(message) : ""}</div>
      {card ? (
        <>
          <h2>
            <bdi>
              {card.name} · {card.id}
            </bdi>
          </h2>
          <small>TCGdex · {card.set}</small>
          <span className={"badge " + card.category}>
            {card.category && t(card.category)} <bdi>{card.type}</bdi>
          </span>
          <p dir="auto">{card.original || t("missingText")}</p>
          {card.translation ? (
            <>
              <b>
                {card.translation.machine ? t("machine") : "TCGdex · " + target}{" "}
                {card.translation.name}
              </b>
              <p dir="auto">{card.translation.text}</p>
            </>
          ) : (
            <strong>{t("missing")}</strong>
          )}
          <b>{t("meaning")}</b>
          <p>{card.category ? t(("h" + card.category) as Key) : t("print")}</p>
          {card.hasAttack && <p>{t("hattack")}</p>}
          {card.hasAbility && <p>{t("hability")}</p>}
          <button onClick={() => view(null)}>{t("choose")}</button>
        </>
      ) : (
        list.map((c) => (
          <button disabled={busy} key={c.id} onClick={() => search(c.id)}>
            <bdi>
              {c.name} · {c.set} {c.id} · #{c.localId}
            </bdi>
            {c.category && (
              <span className={"badge " + c.category}>{t(c.category)}</span>
            )}
          </button>
        ))
      )}
    </>
  );
}
