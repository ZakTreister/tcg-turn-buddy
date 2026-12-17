import { pages } from "./public-pages.js";
import { api } from "./api.js";
import express from "express";
const app = express();
pages(app);
app.use("/api", api());
app.use(
  "/ocr",
  express.static("node_modules/tesseract.js/dist"),
  express.static("node_modules/tesseract.js-core"),
);
for (const lang of ["eng", "heb", "spa", "fra", "deu", "por"])
  app.use(
    "/ocr",
    express.static(
      "node_modules/@tesseract.js-data/" + lang + "/4.0.0_best_int",
    ),
  );
app.get("/health", (_, res) => res.json({ ok: true }));
if (process.argv.includes("--dev"))
  app.use(
    (
      await (
        await import("vite")
      ).createServer({ server: { middlewareMode: true } })
    ).middlewares,
  );
else app.use(express.static("dist"));
app.listen(Number(process.env.PORT || 3000));
