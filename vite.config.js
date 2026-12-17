import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
export default defineConfig({
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/*.sqlite*"],
    },
  },
  plugins: [
    VitePWA({
      registerType: "prompt",
      injectRegister: "script",
      manifest: {
        name: "TCG Turn Buddy",
        short_name: "Turn Buddy",
        start_url: "/",
        display: "standalone",
        theme_color: "#101a30",
        background_color: "#101a30",
        icons: [192, 512].map((n) => ({
          src: "/icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
      workbox: {
        navigateFallback: "/index.html",
        navigateFallbackAllowlist: [/^\/$/],
        globPatterns: ["**/*.{js,html,png,svg,css,webmanifest}"],
        skipWaiting: false,
        clientsClaim: false,
      },
    }),
  ],
});
