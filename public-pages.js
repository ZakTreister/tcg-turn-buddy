import messages from "./src/messages.json" with { type: "json" };
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  cpSync,
  readdirSync,
} from "node:fs";
import { dirname } from "node:path";
const languages = ["en", "he", "es", "fr", "de", "pt-BR"];
const names = [
  "English",
  "עברית",
  "Español",
  "Français",
  "Deutsch",
  "Português (BR)",
];
export const project = "/tcg-turn-buddy/";
const site = "https://zaktreister.github.io" + project;
export function generate(base) {
  const style = readFileSync("src/style.css", "utf8");
  const out = ".static/";
  function write(path, data) {
    mkdirSync(dirname(out + path), { recursive: true });
    writeFileSync(out + path, data);
  }
  cpSync("public", out, { recursive: true });
  const urls = [];
  for (const suffix of ["", "privacy/"])
    languages.forEach((lang, i) => {
      const path = lang + "/" + suffix,
        t = (k) => messages[k][i];
      const title = "TCG Turn Buddy · " + t(suffix ? "policy" : "help"),
        description = t(suffix ? "privacy" : "intro");
      urls.push(site + path);
      write(
        path + "index.html",
        `<!doctype html><html lang="${lang}" dir="${i === 1 ? "rtl" : "ltr"}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${site + path}">
${languages.map((l) => `<link rel="alternate" hreflang="${l}" href="${site + l}/${suffix}">`).join("")}
<link rel="alternate" hreflang="x-default" href="${site}en/${suffix}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta property="og:url" content="${site + path}"><meta property="og:image" content="${site}icon-512.png"><style>${style}</style></head>
<body><article><img width="65" src="${base}mark.svg" alt=""><h1>${title}</h1><p>${description}</p><a class="cta" href="${base}">${t("play")}</a>
${
  suffix
    ? `<p>${t("notice")}</p><p>${t("hosting")}</p><a href="${base + lang}/">${t("help")}</a>`
    : `<h2>${t("turn")}</h2><p>${t("hdraw")} ${t("henergy")} ${t("hevolve")} ${t("hattack")}</p><p>${t("legacy")}</p>
${["item", "support", "tool", "stadium"].map((k) => `<div><span class="badge ${k}">${t(k)}</span> ${t("h" + k)}</div>`).join("")}
<p>${t("privacy")}</p><a href="${base + lang}/privacy/">${t("policy")}</a>`
}
<nav>${languages.map((l, n) => `<a href="${base + l}/${suffix}">${names[n]}</a>`).join(" · ")}</nav></article></body></html>`,
      );
    });
  write(
    "sitemap.xml",
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map((url) => "<url><loc>" + url + "</loc></url>").join("") +
      "</urlset>",
  );
  write(
    "robots.txt",
    "User-agent: *\nAllow: " + project + "\nSitemap: " + site + "sitemap.xml",
  );
  const modules = "node_modules/";
  write(
    "licenses.txt",
    [
      "react/LICENSE",
      "react-dom/LICENSE",
      "scheduler/LICENSE",
      "lucide-react/LICENSE",
      "zod/LICENSE",
      "tesseract.js/LICENSE.md",
      "tesseract.js-core/LICENSE",
    ]
      .map((file) => file + "\n" + readFileSync(modules + file, "utf8"))
      .join("\n"),
  );
  write(
    "ocr/NOTICE.txt",
    "Tesseract.js and Tesseract.js Core, Apache 2.0. Language models from tesseract-ocr/tessdata_best via @tesseract.js-data.\n" +
      readFileSync(modules + "tesseract.js-core/LICENSE", "utf8"),
  );
  function copy(pkg, file) {
    copyFileSync(modules + pkg + "/" + file, out + "ocr/" + file);
  }
  copy("tesseract.js/dist", "worker.min.js");
  copy("tesseract.js/dist", "worker.min.js.LICENSE.txt");
  for (const file of readdirSync(modules + "tesseract.js-core"))
    if (file.endsWith("-lstm.wasm.js")) copy("tesseract.js-core", file);
  for (const code of ["eng", "heb", "spa", "fra", "deu", "por"])
    copy(
      "@tesseract.js-data/" + code + "/4.0.0_best_int",
      code + ".traineddata.gz",
    );
}
