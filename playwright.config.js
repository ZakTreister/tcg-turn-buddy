import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";
const live = process.env.PAGES_LIVE === "1";
const baseURL = live
  ? "https://zaktreister.github.io/tcg-turn-buddy/"
  : "http://localhost:4173/tcg-turn-buddy/";
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 2,
  timeout: 30000,
  use: {
    baseURL,
    launchOptions:
      process.env.CI || !existsSync("/usr/bin/chromium")
        ? {}
        : { executablePath: "/usr/bin/chromium" },
    colorScheme: "dark",
    viewport: { width: 390, height: 844 },
  },
  webServer: live
    ? undefined
    : {
        command: "npm start -- --port 4173 --strictPort",
        url: baseURL,
      },
});
