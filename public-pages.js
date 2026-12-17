import messages from "./src/messages.json" with { type: "json" };
import { readFileSync } from "node:fs";
const style = readFileSync(new URL("./src/style.css", import.meta.url), "utf8");
const languages = ["en", "he", "es", "fr", "de", "pt-BR"];
const names = [
  "English",
  "עברית",
  "Español",
  "Français",
  "Deutsch",
  "Português (BR)",
];
export function pages(app) {
  const base = new URL(process.env.SITE_URL || "http://localhost:3000").origin;
  const urls = [];
  for (const suffix of ["", "/privacy"])
    languages.forEach((lang, i) => {
      const path = "/" + lang + suffix,
        t = (k) => messages[k][i],
        title = "TCG Turn Buddy · " + t(suffix ? "policy" : "help"),
        description = t(suffix ? "privacy" : "intro");
      urls.push(base + path);
      app.get(path, (_, res) =>
        res.type("html")
          .send(`<!doctype html><html lang="${lang}" dir="${i === 1 ? "rtl" : "ltr"}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${base + path}">
${languages.map((l) => `<link rel="alternate" hreflang="${l}" href="${base}/${l + suffix}">`).join("")}
<link rel="alternate" hreflang="x-default" href="${base}/en${suffix}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta property="og:url" content="${base + path}"><meta property="og:image" content="${base}/icon-512.png"><style>${style}</style></head>
<body><article><img width="65" src="/mark.svg" alt=""><h1>${title}</h1><p>${description}</p><a class="cta" href="/">${t("play")}</a>
${
  suffix
    ? `<p>${t("notice")}</p><a href="/${lang}">${t("help")}</a>`
    : `<h2>${t("turn")}</h2><p>${t("hdraw")} ${t("henergy")} ${t("hevolve")} ${t("hattack")}</p><p>${t("legacy")}</p>
${["item", "support", "tool", "stadium"].map((k) => `<div><span class="badge ${k}">${t(k)}</span> ${t("h" + k)}</div>`).join("")}
<p>${t("privacy")}</p><a href="/${lang}/privacy">${t("policy")}</a>`
}
<nav>${languages.map((l, n) => `<a href="/${l + suffix}">${names[n]}</a>`).join(" · ")}</nav></article></body></html>`),
      );
    });
  app.get("/sitemap.xml", (_, res) =>
    res
      .type("xml")
      .send(
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
          urls.map((url) => "<url><loc>" + url + "</loc></url>").join("") +
          "</urlset>",
      ),
  );
  app.get("/robots.txt", (_, res) =>
    res
      .type("text")
      .send(
        "User-agent: *\nDisallow: /api/\nSitemap: " + base + "/sitemap.xml",
      ),
  );
}
