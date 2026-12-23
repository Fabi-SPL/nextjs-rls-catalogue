import { defineConfig, devices } from "@playwright/test";
import { LOCAL } from "./scripts/local.ts";

const baseURL = `http://127.0.0.1:${LOCAL.test.webPort}`;

export default defineConfig({
  testDir: "tests",
  workers: 1, // the tests share one database
  forbidOnly: true,
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], baseURL },
  webServer: {
    command: "node scripts/demo.ts test",
    url: `${baseURL}/sign-in`,
    timeout: 240_000,
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
});
