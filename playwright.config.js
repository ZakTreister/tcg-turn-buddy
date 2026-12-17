import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 2,
  timeout: 30000,
  use: {
    baseURL: "http://localhost:4173",
    launchOptions:
      process.env.CI || !existsSync("/usr/bin/chromium")
        ? {}
        : { executablePath: "/usr/bin/chromium" },
    colorScheme: "dark",
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: "PORT=4173 SITE_URL=http://localhost:4173 node server.js",
    url: "http://localhost:4173/health",
  },
});
