import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["json", { outputFile: `docs/evidence/${process.env.PW_EVIDENCE_PHASE??'01'}-playwright.json` }]],
  use: { baseURL: "http://127.0.0.1:3000", browserName: "chromium", channel: "chrome", trace: "retain-on-failure" },
  webServer: { command: "npm run start", url: "http://127.0.0.1:3000", reuseExistingServer: true, timeout: 60000 },
});
