import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { generate, project } from "./public-pages.js";
export default defineConfig(({ command, isPreview }) => {
  const base = command === "build" || isPreview ? project : "/";
  generate(base);
  return {
    base,
    publicDir: ".static",
    appType: "mpa",
    server: {
      fs: {
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/*.sqlite*"],
      },
    },
    plugins: [
      {
        name: "local-directory-index",
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            const path = req.url?.split("?")[0];
            if (/^\/(en|he|fr|es|pt-BR|de)\/(privacy\/)?$/.test(path)) {
              req.url = path + "index.html";
            }
            next();
          });
        },
      },
      VitePWA({
        registerType: "prompt",
        injectRegister: "script",
        manifest: {
          name: "TCG Turn Buddy",
          short_name: "Turn Buddy",
          start_url: base,
          scope: base,
          display: "standalone",
          theme_color: "#101a30",
          background_color: "#101a30",
          icons: [192, 512].map((n) => ({
            src: base + "icon-" + n + ".png",
            sizes: n + "x" + n,
            type: "image/png",
          })),
        },
        workbox: {
          navigateFallback: base + "index.html",
          navigateFallbackAllowlist: [/^\/tcg-turn-buddy\/$/],
          globIgnores: ["ocr/**"],
          globPatterns: ["**/*.{js,html,png,svg,css,webmanifest}"],
          skipWaiting: false,
          clientsClaim: false,
        },
      }),
    ],
  };
});
