import { z } from "zod";
import messages from "./messages.json";
export const langs = ["en", "he", "es", "fr", "de", "pt-BR"] as const;
export const names = [
  "English",
  "עברית",
  "Español",
  "Français",
  "Deutsch",
  "Português (BR)",
];
export const prefs = z.object({
  lang: z.enum(langs),
  target: z.enum(langs),
  theme: z.enum(["system", "dark", "light"]),
  mode: z.enum(["strict", "flex"]),
  buzz: z.boolean(),
  wake: z.boolean(),
});
export type Prefs = z.infer<typeof prefs>;
export type Key = keyof typeof messages;
export type T = (key: Key) => string;
export function translate(lang: Prefs["lang"]): T {
  return (key) => messages[key][langs.indexOf(lang)] || messages[key][0];
}
export function defaults(): Prefs {
  const lang =
    langs.find((l) => navigator.language.startsWith(l.slice(0, 2))) || "en";
  return {
    lang,
    target: lang,
    mode: "strict",
    theme: "system",
    buzz: true,
    wake: true,
  };
}
export function Settings({
  p,
  set,
  t,
}: {
  p: Prefs;
  set: (v: Prefs) => void;
  t: T;
}) {
  return (
    <>
      {(["lang", "target", "mode", "theme"] as const).map((k) => (
        <label key={k}>
          {t(k)}
          <select
            value={p[k]}
            onChange={(e) => set(prefs.parse({ ...p, [k]: e.target.value }))}
          >
            {prefs.shape[k].options.map((v) => (
              <option key={v} value={v}>
                {langs.includes(v as Prefs["lang"])
                  ? names[langs.indexOf(v as Prefs["lang"])]
                  : t(v as Key)}
              </option>
            ))}
          </select>
        </label>
      ))}
      {(["wake", "buzz"] as const).map((k) => (
        <label key={k}>
          {t(k)}
          <input
            type="checkbox"
            checked={p[k]}
            onChange={() => set({ ...p, [k]: !p[k] })}
          />
        </label>
      ))}
      <p>{t("privacy")}</p>
    </>
  );
}
