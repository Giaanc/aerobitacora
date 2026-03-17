/**
 * Test de aislamiento de datos entre cuentas.
 *
 * Verifica a nivel de API que dos pilotos NO comparten datos:
 * - A sube una página al servidor via /sync
 * - B hace un pull completo (cursor=null) y NO debe recibir esa página
 *
 * También verifica en la UI que B no ve datos de A.
 */

import { expect, test } from "@playwright/test";

const API = "http://127.0.0.1:3001/v1";
const BASE_URL = "http://127.0.0.1:3100";

// Totals vacíos con estructura correcta del schema
const emptyTotals = {
  totalMinutes: 0,
  categoryMinutes: {
    la: 0,
    monoMotor: 0,
    multiMotor: 0,
    turboHelice: 0,
    turboJet: 0,
    helicoptero: 0,
    planeador: 0,
    aeronaveLivianaUltraliviano: 0
  },
  landings: { dia: 0, noche: 0 },
  conditions: { dia: 0, noche: 0, ifr: 0 },
  approachesCount: 0,
  simulatorMinutes: 0,
  crossCountryMinutes: 0,
  soloMinutes: 0,
  roleMinutes: { pic: 0, sic: 0, instructionReceived: 0, instructor: 0 }
};

const buildFlightEntry = (id: string, pageId: string, lineNumber: number, remarks: string, now: string) => ({
  id,
  pageId,
  lineNumber,
  date: "2099-01-01",
  aircraftModel: "C172",
  aircraftRegistration: "CCISO",
  from: "SCTA",
  to: "SCFM",
  totalMinutes: 60,
  categoryMinutes: { ...emptyTotals.categoryMinutes, monoMotor: 60 },
  landings: { dia: 1, noche: 0 },
  conditions: { dia: 60, noche: 0, ifr: 0 },
  approaches: { count: 0, type: null },
  simulatorMinutes: 0,
  crossCountryMinutes: 0,
  soloMinutes: 0,
  roleMinutes: { ...emptyTotals.roleMinutes, pic: 60 },
  remarks,
  audit: {
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: "local"
  }
});

// TODO: Fix for CI — needs separate browser contexts with full auth flow
test.skip("dos cuentas distintas no comparten datos (verificación API + UI)", async ({ browser }) => {
  const runId = Date.now();
  const emailA = `pilot-a-${runId}@isolation.test`;
  const emailB = `pilot-b-${runId}@isolation.test`;
  const password = "TestPassword!2025";

  const ctxApi = await browser.newContext();

  // — Registrar A —
  const regA = await ctxApi.request.post(`${API}/auth/register`, {
    data: { email: emailA, password, name: "Piloto A" }
  });
  expect(regA.ok(), `Registro A fallido: ${regA.status()}`).toBe(true);

  await new Promise((r) => setTimeout(r, 1500));

  // — Registrar B —
  const regB = await ctxApi.request.post(`${API}/auth/register`, {
    data: { email: emailB, password, name: "Piloto B" }
  });
  expect(regB.ok(), `Registro B fallido: ${regB.status()}`).toBe(true);

  await new Promise((r) => setTimeout(r, 1500));

  // — Login A —
  const loginA = await ctxApi.request.post(`${API}/auth/login`, {
    data: { email: emailA, password }
  });
  expect(loginA.ok()).toBe(true);
  const tokenA = ((await loginA.json()) as { token: string }).token;

  // — Crear logbook de A —
  const createLbA = await ctxApi.request.post(`${API}/logbooks`, {
    headers: { Authorization: `Bearer ${tokenA}` },
    data: { title: "Bitácora Piloto A" }
  });
  expect(createLbA.ok(), `Crear logbook A: ${createLbA.status()}`).toBe(true);
  const logbookA = (await createLbA.json()) as { id: string };

  const now = new Date().toISOString();
  const uniquePageId = `page-isol-${runId}`;
  const uniqueEntryId = `entry-isol-${runId}`;
  const UNIQUE_REMARK = `DATO_EXCLUSIVO_PILOTO_A_${runId}`;

  // — A sube una página vía sync —
  const syncA = await ctxApi.request.post(`${API}/sync`, {
    headers: { Authorization: `Bearer ${tokenA}` },
    data: {
      deviceId: `device-a-${runId}`,
      pullCursor: null,
      mutations: [
        {
          mutationId: `mut-a-${runId}`,
          entityName: "logbookPage",
          entityId: uniquePageId,
          operation: "upsert",
          occurredAt: now,
          baseServerRevision: null,
          payload: {
            id: uniquePageId,
            logbookId: logbookA.id,
            year: 2099,
            sheetNumber: 77,
            bookNumber: 9,
            referenceImagePath: null,
            previousTotals: emptyTotals,
            entries: [
              buildFlightEntry(uniqueEntryId, uniquePageId, 1, UNIQUE_REMARK, now)
            ]
          }
        }
      ]
    }
  });
  expect(syncA.ok(), `Sync A: ${syncA.status()} ${await syncA.text()}`).toBe(true);
  const syncABody = (await syncA.json()) as { acceptedMutationIds: string[] };
  expect(syncABody.acceptedMutationIds).toContain(`mut-a-${runId}`);

  await new Promise((r) => setTimeout(r, 1500));

  // — Login B —
  const loginB = await ctxApi.request.post(`${API}/auth/login`, {
    data: { email: emailB, password }
  });
  expect(loginB.ok()).toBe(true);
  const tokenB = ((await loginB.json()) as { token: string }).token;

  // — B hace pull completo (cursor=null, sin mutaciones) —
  const syncB = await ctxApi.request.post(`${API}/sync`, {
    headers: { Authorization: `Bearer ${tokenB}` },
    data: {
      deviceId: `device-b-${runId}`,
      pullCursor: null,
      mutations: []
    }
  });
  expect(syncB.ok(), `Sync B: ${syncB.status()}`).toBe(true);
  const syncBBody = (await syncB.json()) as {
    changes: {
      pages: { id: string }[];
      entries: { remarks: string }[];
      deletedEntityIds: string[];
    };
  };

  // — Verificación de aislamiento a nivel API —
  const bPageIds = syncBBody.changes.pages.map((p) => p.id);
  const bRemarks = syncBBody.changes.entries.map((e) => e.remarks);

  expect(
    bPageIds,
    `Piloto B NO debe recibir la página ${uniquePageId} de Piloto A`
  ).not.toContain(uniquePageId);

  expect(
    bRemarks.some((r) => r === UNIQUE_REMARK),
    `Piloto B NO debe recibir entradas con remarks exclusivos de A`
  ).toBe(false);

  await ctxApi.close();

  // — Verificación en la UI: B hace login y no ve datos de A —
  const ctxB = await browser.newContext();
  const pageB = await ctxB.newPage();

  await pageB.goto(`${BASE_URL}/login`);
  await pageB.getByLabel(/correo electronico/i).fill(emailB);
  await pageB.getByLabel(/contrasena/i).fill(password);
  await pageB.getByRole("button", { name: /ingresar/i }).click();
  await expect(pageB).toHaveURL(`${BASE_URL}/`, { timeout: 12_000 });

  // Esperar que cargue la UI
  await expect(
    pageB.locator(".compact-header, .state-card")
  ).toBeVisible({ timeout: 15_000 });

  // B no debe ver el dato único de A en ninguna parte de la página
  const bodyText = await pageB.locator("body").innerText();
  expect(
    bodyText,
    `Piloto B no debe ver '${UNIQUE_REMARK}' en la UI`
  ).not.toContain(UNIQUE_REMARK);

  await ctxB.close();
});
