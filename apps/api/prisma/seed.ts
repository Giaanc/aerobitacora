/* eslint-disable no-console */
/**
 * Seed script for AeroBitacora.
 *
 * Uses PrismaClient with @prisma/adapter-libsql for SQLite support.
 *
 * Usage:
 *   DATABASE_URL="file:./aerobitacora.db" pnpm --filter @aerobitacora/api run db:seed
 */

import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import * as bcrypt from "bcrypt";

const url = process.env.DATABASE_URL ?? "file:./aerobitacora.db";
const adapter = new PrismaLibSql({ url });
const prisma = new PrismaClient({ adapter });

// ── Helpers ────────────────────────────────────────────────────────────────

/** Math.round(decimalHours * 60), matching hoursTenthsToMinutes in shared. */
function tenths(decimalHours: number): number {
  return Math.round(decimalHours * 60);
}

function emptyCategory() {
  return {
    la: 0,
    monoMotor: 0,
    multiMotor: 0,
    turboHelice: 0,
    turboJet: 0,
    helicoptero: 0,
    planeador: 0,
    aeronaveLivianaUltraliviano: 0,
  };
}

function emptyCondition() {
  return { dia: 0, noche: 0, ifr: 0 };
}

function emptyRole() {
  return { pic: 0, sic: 0, instructionReceived: 0, instructor: 0 };
}

function emptyTotals() {
  return {
    totalMinutes: 0,
    categoryMinutes: emptyCategory(),
    landings: { dia: 0, noche: 0 },
    conditions: emptyCondition(),
    approachesCount: 0,
    simulatorMinutes: 0,
    crossCountryMinutes: 0,
    soloMinutes: 0,
    roleMinutes: emptyRole(),
  };
}

/**
 * Build a FlightEntry object matching the LogbookPage domain type exactly.
 */
function buildEntry({
  id,
  pageId,
  lineNumber,
  date,
  registration,
  from,
  to,
  totalMin,
  dayLandings,
  ifrMin = 0,
  crossMin = 0,
  remark,
  nowTs,
}: {
  id: string;
  pageId: string;
  lineNumber: number;
  date: string;
  registration: string;
  from: string;
  to: string;
  totalMin: number;
  dayLandings: number;
  ifrMin?: number;
  crossMin?: number;
  remark: string;
  nowTs: string;
}) {
  return {
    id,
    pageId,
    lineNumber,
    date,
    aircraftModel: "C172",
    aircraftRegistration: registration,
    from,
    to,
    totalMinutes: totalMin,
    categoryMinutes: { ...emptyCategory(), monoMotor: totalMin },
    landings: { dia: dayLandings, noche: 0 },
    conditions: { dia: totalMin, noche: 0, ifr: ifrMin },
    approaches: { count: 0, type: null },
    simulatorMinutes: 0,
    crossCountryMinutes: crossMin,
    soloMinutes: 0,
    roleMinutes: {
      pic: totalMin,
      sic: 0,
      instructionReceived: totalMin,
      instructor: 0,
    },
    remarks: remark,
    raw: {
      paperColumns: {
        duracion: (totalMin / 60).toFixed(1),
        aterrizajesDia: String(dayLandings),
      },
      uncertainFields: [],
    },
    audit: {
      createdAt: nowTs,
      updatedAt: nowTs,
      deletedAt: null,
      syncStatus: "synced",
    },
  };
}

// ── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const now = new Date().toISOString();

  // 1. Upsert demo pilot
  const passwordHash = await bcrypt.hash("demo1234", 10);

  const pilotId = "pilot-demo-001";
  const pilot = await prisma.pilot.upsert({
    where: { email: "demo@aerobitacora.com" },
    update: {},
    create: {
      id: pilotId,
      email: "demo@aerobitacora.com",
      passwordHash,
      name: "Piloto Demo",
      licenseNumber: "COL-CPL-DEMO",
      createdAt: now,
      updatedAt: now,
    },
  });
  console.log(`✈ Piloto demo listo: ${pilot.email} (password: demo1234)`);

  // 2. Upsert logbook
  const logbookId = "logbook-demo-001";
  await prisma.logbook.upsert({
    where: { id: logbookId },
    update: {},
    create: {
      id: logbookId,
      pilotId,
      title: "Bitacora CPL",
      createdAt: now,
      updatedAt: now,
    },
  });
  console.log("Bitacora lista: Bitacora CPL");

  // 3. Build sample page payload (matches LogbookPage domain type exactly)
  const pageId = "page-demo-001";

  const previousTotals = {
    ...emptyTotals(),
    totalMinutes: tenths(155.7),   // 9342
    categoryMinutes: { ...emptyCategory(), monoMotor: tenths(143.7) }, // 8622
    landings: { dia: 248, noche: 0 },
    conditions: { dia: tenths(151.2), noche: 0, ifr: tenths(47.0) }, // 9072, 2820
    crossCountryMinutes: tenths(98.1), // 5886
    roleMinutes: {
      pic: tenths(155.7),                 // 9342
      sic: 0,
      instructionReceived: tenths(130.5), // 7830
      instructor: 0,
    },
  };

  const entries = [
    buildEntry({ id: "entry-demo-001", pageId, lineNumber: 1, date: "2024-11-06", registration: "CAIV",  from: "SCAN", to: "LOCAL", totalMin: tenths(1.3), dayLandings: 4, remark: "CPL reciente",       nowTs: now }),
    buildEntry({ id: "entry-demo-002", pageId, lineNumber: 2, date: "2024-11-19", registration: "CCAE",  from: "SCAN", to: "LOCAL", totalMin: tenths(1.3), dayLandings: 7, remark: "CPL MB4 dual",       nowTs: now }),
    buildEntry({ id: "entry-demo-003", pageId, lineNumber: 3, date: "2024-11-25", registration: "CAIV",  from: "SCAN", to: "SCAN",  totalMin: tenths(1.0), dayLandings: 1, remark: "IFR ZAC canc.",      nowTs: now }),
    buildEntry({ id: "entry-demo-004", pageId, lineNumber: 4, date: "2024-12-23", registration: "CAAZ",  from: "SCAN", to: "LOCAL", totalMin: tenths(1.3), dayLandings: 8, remark: "CPL MB1 RE",         nowTs: now }),
    buildEntry({ id: "entry-demo-005", pageId, lineNumber: 5, date: "2024-12-27", registration: "CAAZ",  from: "SCAN", to: "SCAN",  totalMin: tenths(2.4), dayLandings: 2, ifrMin: tenths(2.4), remark: "IFR1 RE",      nowTs: now }),
    buildEntry({ id: "entry-demo-006", pageId, lineNumber: 6, date: "2024-12-29", registration: "CCAK",  from: "SCAN", to: "SCCH",  totalMin: tenths(2.2), dayLandings: 1, crossMin: tenths(2.2), remark: "CPL NAV 2 (1)", nowTs: now }),
    buildEntry({ id: "entry-demo-007", pageId, lineNumber: 7, date: "2024-12-28", registration: "CCAK",  from: "SCCH", to: "SCAN",  totalMin: tenths(0.5), dayLandings: 1, crossMin: tenths(0.5), remark: "CPL NAV 2 (2)", nowTs: now }),
    buildEntry({ id: "entry-demo-008", pageId, lineNumber: 8, date: "2025-01-13", registration: "CCAK",  from: "SCCH", to: "SCAN",  totalMin: tenths(2.8), dayLandings: 4, crossMin: tenths(2.8), remark: "CPL final de curso", nowTs: now }),
  ];

  // The LogbookPage payload stored as JSON in stored_pages.payload
  const samplePage = {
    id: pageId,
    logbookId,
    year: 2024,
    sheetNumber: 12,
    bookNumber: null,
    referenceImagePath: null,
    previousTotals,
    entries,
  };

  // 4. Upsert the stored page
  await prisma.storedPage.upsert({
    where: { id: pageId },
    update: {},
    create: {
      id: pageId,
      pilotId,
      logbookId,
      payload: samplePage,
      serverRevision: 1,
      updatedAt: now,
      deletedAt: null,
    },
  });

  // 5. Create/ensure initial sync revision
  await prisma.syncRevision.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, value: 1 },
  });

  // 6. Create changelog entry (only if page was new — check existing)
  const existingChangelog = await prisma.changeLogEntry.findFirst({
    where: { entityId: pageId, entityName: "logbookPage" },
  });

  if (!existingChangelog) {
    await prisma.changeLogEntry.create({
      data: {
        pilotId,
        revision: 1,
        entityName: "logbookPage",
        entityId: pageId,
        changedAt: now,
        deletedAt: null,
      },
    });
  }

  console.log("Hoja de vuelo lista: 2024 / hoja 12 (8 entradas)");
  console.log("\nSeed completado. Credenciales demo:");
  console.log("  Email:    demo@aerobitacora.com");
  console.log("  Password: demo1234");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
