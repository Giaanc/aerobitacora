import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const seedSheetName = /2024\s*[\u00b7.]\s*hoja\s*12/i;
const createdSheetName = /2025\s*[\u00b7.]\s*hoja\s*01/i;
const persistedRemark = "Tramo local persistente E2E";

const acceptNextDialog = (page: Page) => {
  page.once("dialog", async (dialog) => {
    await dialog.accept();
  });
};

const waitForStablePersistence = async (page: Page) => {
  await expect(page.locator(".editor-card").getByText("Guardado local")).toBeVisible();
  await expect(page.locator(".table-card").getByText("0 sync pendientes")).toBeVisible({ timeout: 20_000 });
};

const resetLocalData = async (page: Page) => {
  acceptNextDialog(page);
  await page.getByRole("button", { name: "Restablecer almacenamiento local" }).click();
};

const updatePageMetadata = async (page: Page, values: { year: number; sheetNumber: number; bookNumber: number }) => {
  const metadataCard = page.locator(".metadata-card");

  await metadataCard.getByLabel("Ano").fill(String(values.year));
  await metadataCard.getByLabel("Hoja").fill(String(values.sheetNumber));
  await metadataCard.getByLabel("Libro").fill(String(values.bookNumber));
  await page.getByRole("button", { name: "Aplicar metadata" }).click();
};

const updateRemarks = async (page: Page, remarks: string) => {
  const editorCard = page.locator(".editor-card");

  await editorCard.getByLabel("Observaciones").fill(remarks);
  await page.getByRole("button", { name: "Aplicar cambios" }).click();
};

const createDevicePage = async (context: BrowserContext) => {
  const page = await context.newPage();
  await page.goto("/");
  return page;
};

test("preserves a local-first sheet flow through reset, edits, switching, and reload", async ({ page }) => {
  await page.goto("/");

  const metadataCard = page.locator(".metadata-card");
  const editorCard = page.locator(".editor-card");
  const tableBody = page.locator("tbody");

  await expect(page.getByRole("button", { name: "Nueva hoja" })).toBeVisible();

  acceptNextDialog(page);
  await page.getByRole("button", { name: "Restablecer almacenamiento local" }).click();

  await expect(page.getByRole("button", { name: seedSheetName }).first()).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(8);
  await waitForStablePersistence(page);

  await page.getByRole("button", { name: "Nueva hoja" }).click();

  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByText("Nueva hoja local")).toBeVisible();
  await waitForStablePersistence(page);

  await metadataCard.getByLabel("Ano").fill("2024");
  await metadataCard.getByLabel("Hoja").fill("12");
  await page.getByRole("button", { name: "Aplicar metadata" }).click();

  await expect(page.getByText("Ya existe otra hoja con ano 2024 y numero 12.")).toBeVisible();

  await metadataCard.getByLabel("Ano").fill("2025");
  await metadataCard.getByLabel("Hoja").fill("1");
  await metadataCard.getByLabel("Libro").fill("7");
  await page.getByRole("button", { name: "Aplicar metadata" }).click();

  await expect(page.getByText("Ya existe otra hoja con ano 2024 y numero 12.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: createdSheetName })).toBeVisible();
  await waitForStablePersistence(page);

  await editorCard.getByLabel("Modelo").fill("PA-28");
  await editorCard.getByLabel("Matricula").fill("CCPW1");
  await editorCard.getByLabel("Desde").fill("SCTB");
  await editorCard.getByLabel("Hasta").fill("SCAR");
  await editorCard.getByLabel("Tiempo total").fill("1.7");
  await editorCard.getByLabel("Travesia").fill("0.9");
  await editorCard.getByLabel("Aterrizajes dia").fill("2");
  await editorCard.getByLabel("Observaciones").fill(persistedRemark);
  await page.getByRole("button", { name: "Aplicar cambios" }).click();

  await expect(tableBody).toContainText("PA-28");
  await expect(tableBody).toContainText("CCPW1");
  await expect(tableBody).toContainText("SCTB");
  await expect(tableBody).toContainText("SCAR");
  await expect(tableBody).toContainText(persistedRemark);
  await waitForStablePersistence(page);
  await expect(page.getByRole("button", { name: createdSheetName })).toContainText("Sync: synced");

  await page.getByRole("button", { name: seedSheetName }).first().click();

  await expect(tableBody).toContainText("CPL reciente");
  await expect(tableBody).not.toContainText(persistedRemark);

  await page.getByRole("button", { name: createdSheetName }).click();

  await expect(tableBody).toContainText("PA-28");
  await expect(tableBody).toContainText("CCPW1");
  await expect(tableBody).toContainText(persistedRemark);

  await page.reload();

  // After reload, explicitly navigate to the created sheet (avoids depending on auto-selection
  // order when multiple sheets exist due to server state from concurrent test runs)
  await expect(page.getByRole("button", { name: createdSheetName })).toBeVisible();
  await page.getByRole("button", { name: createdSheetName }).click();
  await expect(tableBody).toContainText("PA-28");
  await expect(tableBody).toContainText("CCPW1");
  await expect(tableBody).toContainText(persistedRemark);
  await waitForStablePersistence(page);
});

test("resolves a stale local page conflict across two browser contexts", async ({ browser }, testInfo) => {
  // Use the same auth state so both devices authenticate as the same test pilot
  const storageState = testInfo.project.use.storageState as string;
  const contextA = await browser.newContext({ storageState });
  const contextB = await browser.newContext({ storageState });
  const uniqueYear = 2030 + (Date.now() % 40);
  const uniqueSheetNumber = (Date.now() % 80) + 10;
  const uniqueBookNumber = (Date.now() % 9) + 1;
  const uniqueSheetName = new RegExp(
    `${uniqueYear}\\s*[\\u00b7.]\\s*hoja\\s*${String(uniqueSheetNumber).padStart(2, "0")}`,
    "i"
  );
  const remoteRemark = `Cambio remoto ${Date.now()}`;
  const localRemark = `Cambio local con conflicto ${Date.now()}`;

  try {
    const pageA = await createDevicePage(contextA);
    await resetLocalData(pageA);
    await waitForStablePersistence(pageA);

    await updatePageMetadata(pageA, {
      year: uniqueYear,
      sheetNumber: uniqueSheetNumber,
      bookNumber: uniqueBookNumber
    });
    await expect(pageA.getByRole("button", { name: uniqueSheetName })).toBeVisible();
    await waitForStablePersistence(pageA);

    const pageB = await createDevicePage(contextB);
    await pageB.getByRole("button", { name: "Sincronizar ahora" }).click();
    await expect(pageB.getByRole("button", { name: uniqueSheetName })).toBeVisible();
    await pageB.getByRole("button", { name: uniqueSheetName }).click();
    await expect(pageB.locator("tbody")).toContainText("CPL reciente");

    await updateRemarks(pageA, remoteRemark);
    await expect(pageA.locator("tbody")).toContainText(remoteRemark);
    await waitForStablePersistence(pageA);

    await updateRemarks(pageB, localRemark);
    await expect(pageB.getByText("La hoja cambio en otro dispositivo.")).toBeVisible();
    await expect(pageB.getByRole("button", { name: "Conservar local y resincronizar" })).toBeVisible();
    await expect(pageB.getByRole("button", { name: uniqueSheetName })).toContainText("Sync: conflicto");

    await pageB.getByRole("button", { name: "Conservar local y resincronizar" }).click();

    await expect(pageB.getByText("La hoja cambio en otro dispositivo.")).toHaveCount(0);
    await expect(pageB.locator("tbody")).toContainText(localRemark);
    await waitForStablePersistence(pageB);
    await expect(pageB.getByRole("button", { name: uniqueSheetName })).toContainText("Sync: synced");

    await pageA.getByRole("button", { name: "Sincronizar ahora" }).click();
    await expect(pageA.locator("tbody")).toContainText(localRemark);
    await waitForStablePersistence(pageA);
  } finally {
    await contextB.close();
    await contextA.close();
  }
});
