import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const apiPort = 3001;
const workspaceRoot = path.resolve(__dirname, "../..");

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    storageState: "e2e/.auth/state.json",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure"
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"]
      }
    }
  ],
  webServer: [
    {
      command: "pnpm --filter @aerobitacora/api exec tsx src/main.ts",
      url: `http://127.0.0.1:${apiPort}/v1/health`,
      cwd: workspaceRoot,
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 120_000
    },
    {
      command: "pnpm start:e2e",
      url: `http://127.0.0.1:${port}`,
      cwd: __dirname,
      reuseExistingServer: !process.env.CI,
      stdout: "pipe",
      stderr: "pipe",
      timeout: 120_000
    }
  ]
});
