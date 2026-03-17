import { expect, test } from "@playwright/test";

// Reusable sync mock — prevents auth/export tests from polluting the shared API state.
// Tests that don't need real sync use this to avoid "stale_base_revision" rejections
// that would cause subsequent sync tests to see non-zero pending mutations.
const mockSyncOk = {
  acceptedMutationIds: [] as string[],
  rejectedMutations: [] as unknown[],
  pullCursor: "0",
  serverRevision: "0",
  changes: {
    pages: [],
    pageServerRevisions: {},
    entries: [],
    deletedEntityIds: [],
    logbooks: []
  }
};

// ─── Auth recovery ────────────────────────────────────────────────────────────

test("shows pilot name when ab_user display cookie is missing but ab_token is valid", async ({
  page,
  context,
}) => {
  // Prevent this test from syncing local demo data to the shared API instance.
  await page.route("/api/sync", (route) => route.fulfill({ status: 201, json: mockSyncOk }));

  // The global setup already registered "Piloto E2E" and saved ab_token + ab_user.
  // Simulate the display cookie being cleared (e.g. browser storage event) while
  // the httpOnly JWT is still present.
  const all = await context.cookies();
  const withoutDisplay = all.filter((c) => c.name !== "ab_user");
  await context.clearCookies();
  await context.addCookies(withoutDisplay);

  await page.goto("/");

  // If empty state, create a page first so the header renders
  const createBtn = page.getByRole("button", { name: "Crear primera hoja" });
  if (await createBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await createBtn.click();
    await expect(page.locator(".compact-header")).toBeVisible({ timeout: 10000 });
  }

  // The auth context should call /api/auth/me, recover the session, and show the name.
  const pilotSpan = page.locator(".header-pilot-name");
  await expect(pilotSpan).toBeVisible({ timeout: 8000 });
  await expect(pilotSpan).toContainText("Piloto E2E");
});

test("redirects to login page when user is not authenticated", async ({ page, context }) => {
  // Strip all auth cookies so the user is completely anonymous.
  await context.clearCookies();

  await page.goto("/");

  // /api/auth/me should return { pilotId: null, ... } with 200 — no console 401.
  const errorLogs: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errorLogs.push(msg.text());
  });

  // Middleware redirects unauthenticated users to /login.
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("heading", { name: /bienvenido/i })).toBeVisible();

  // Verify there are no 401 errors in the console from /api/auth/me.
  const authMeErrors = errorLogs.filter((t) => t.includes("401") && t.includes("auth/me"));
  expect(authMeErrors).toHaveLength(0);
});

test("shows an actionable hint when the auth backend is unreachable", async ({ page, context }) => {
  await context.clearCookies();
  await page.route("/api/auth/login", (route) =>
    route.fulfill({ status: 503, json: { error: "upstream_unreachable" } })
  );

  await page.goto("/login");
  await page.getByLabel(/correo electronico/i).fill("piloto@ejemplo.com");
  await page.getByLabel(/contrasena/i).fill("12345678");
  await page.getByRole("button", { name: /ingresar/i }).click();

  const alert = page.locator(".auth-message--error");
  await expect(alert).toContainText("No se puede conectar con el backend.");
  await expect(alert).toContainText("pnpm dev:web");
  await expect(alert).toContainText("pnpm dev:api");
});

// ─── Excel export button ──────────────────────────────────────────────────────

test("Excel export button is visible in the header", async ({ page }) => {
  // Prevent sync from polluting API state.
  await page.route("/api/sync", (route) => route.fulfill({ status: 201, json: mockSyncOk }));

  await page.goto("/");

  // If empty state, create a page first so the header (with Excel button) renders
  const createBtn = page.getByRole("button", { name: "Crear primera hoja" });
  if (await createBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await createBtn.click();
    await expect(page.locator(".compact-header")).toBeVisible({ timeout: 10000 });
  }

  const exportBtn = page.getByRole("button", { name: /excel/i });
  await expect(exportBtn).toBeVisible();
  await expect(exportBtn).not.toBeDisabled();
});
