import { defineConfig, devices } from "@playwright/test";
import { LOCAL } from "./scripts/local.ts";

const baseURL = `http://127.0.0.1:${LOCAL.test.webPort}`;

export default defineConfig({
  testDir: "tests",
  workers: 1, // the tests share one database
  forbidOnly: true,
  reporter: [["list"]],
  // In this order: the database tests count the seeded rows, before a browser test has changed any.
  projects: [
    { name: "database", testMatch: "database.spec.ts" },
    { name: "browser", testMatch: "catalogue.spec.ts", use: { ...devices["Desktop Chrome"], baseURL } },
  ],
  webServer: {
    command: "node scripts/demo.ts test",
    url: `${baseURL}/sign-in`,
    timeout: 240_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
