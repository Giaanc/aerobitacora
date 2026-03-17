import { chromium, type FullConfig } from "@playwright/test";

const BASE_URL = "http://127.0.0.1:3100";

export default async function globalSetup(_config: FullConfig) {
  // Generate a unique test user per run to avoid data pollution from previous runs
  const runId = Date.now();
  const TEST_EMAIL = `e2e-test-${runId}@aerobitacora.dev`;
  const TEST_PASSWORD = "E2eTestPassword!2025";
  const TEST_NAME = "Piloto E2E";

  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  const registerRes = await page.request.post(`${BASE_URL}/api/auth/register`, {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD, name: TEST_NAME }
  });

  if (!registerRes.ok()) {
    throw new Error(`E2E auth setup failed (register): ${registerRes.status()} ${await registerRes.text()}`);
  }

  // Save cookies so every test context starts authenticated with this fresh pilot
  await context.storageState({ path: "e2e/.auth/state.json" });
  await browser.close();
}
