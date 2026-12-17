import { useEffect, useRef, useState } from "react";
import {
  translate,
  langs,
  names,
  type T,
  type Prefs,
  type Key,
} from "./settings";
import type { Worker } from "tesseract.js";
import { Camera } from "lucide-react";
import { categories, matchLabel } from "./cards";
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
  const [raw, readText] = useState("");
  const [label, choose] = useState("");
  const category = matchLabel(label);
  const localize = translate(target);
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
    readText("");
    choose("");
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
      const local = new URL(import.meta.env.BASE_URL + "ocr", location.origin)
        .href;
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
      if (seq !== generation.current) return;
      readText(data.text.slice(0, 5000));
      choose(data.text.split("\n").find((line) => matchLabel(line)) || "");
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
  return (
    <>
      <small>{t("notice")}</small>
      <strong>{t("unavailable")}</strong>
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
      <div role="status">{busy ? t("loading") : message ? t(message) : ""}</div>
      {raw && (
        <>
          <p dir="auto">{raw}</p>
          {(["name", "number"] as const).map((k) => (
            <label key={k}>
              {t(k)}
              <input
                value={fields[k]}
                dir="auto"
                onChange={(e) => set({ ...fields, [k]: e.target.value })}
              />
            </label>
          ))}
        </>
      )}
      <label>
        {t("searchHint")}
        <input
          dir="auto"
          value={label}
          onChange={(e) => choose(e.target.value)}
        />
      </label>
      <div className="group" style={{ flexWrap: "wrap" }}>
        {categories.map((k) => (
          <button key={k} className={"badge " + k} onClick={() => choose(t(k))}>
            {t(k)}
          </button>
        ))}
      </div>
      {category && (
        <div aria-live="polite">
          <bdi className={"badge " + category}>{localize(category)}</bdi>
          <p>{t(("h" + category) as Key)}</p>
        </div>
      )}
    </>
  );
}
