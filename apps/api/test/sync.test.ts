import assert from "node:assert/strict";
import test from "node:test";
import type { AddressInfo } from "node:net";
import {
  sampleLogbookPage,
  type LogbookPage,
  type SyncRequest,
  type SyncResponse
} from "@aerobitacora/shared";
import { createApp } from "../src/app.factory";

const _jsonHeaders = {
  "content-type": "application/json"
};

function createPage(pageId: string): LogbookPage {
  const page = structuredClone(sampleLogbookPage);

  return {
    ...page,
    id: pageId,
    entries: page.entries.map((entry, index) => ({
      ...entry,
      id: `${pageId}-entry-${index + 1}`,
      pageId
    }))
  };
}

async function withTestServer(run: (baseUrl: string) => Promise<void>) {
  const app = await createApp();
  await app.listen(0, "127.0.0.1");

  const address = app.getHttpServer().address() as AddressInfo | null;
  assert.ok(address);

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await app.close();
  }
}

async function registerPilot(baseUrl: string, email: string, password: string): Promise<string> {
  const response = await fetch(`${baseUrl}/v1/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = await response.json() as { token: string };
  return body.token;
}

async function postSync(baseUrl: string, payload: SyncRequest | Record<string, unknown>, token?: string) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers["authorization"] = `Bearer ${token}`;
  const response = await fetch(`${baseUrl}/v1/sync`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload)
  });
  const body = (await response.json()) as Record<string, unknown>;

  return { response, body };
}

test("accepts a logbook page upsert and returns pulled changes", async () => {
  await withTestServer(async (baseUrl) => {
    const token = await registerPilot(baseUrl, 'pilot1@test.com', 'password123');
    const page = createPage("page-upsert");
    const request: SyncRequest = {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-upsert-1",
          entityName: "logbookPage",
          entityId: page.id,
          operation: "upsert",
          occurredAt: "2026-03-15T10:00:00.000Z",
          baseServerRevision: null,
          payload: page
        }
      ]
    };

    const { response, body } = await postSync(baseUrl, request, token);

    assert.equal(response.status, 201);

    const syncResponse = body as unknown as SyncResponse;
    assert.deepEqual(syncResponse.acceptedMutationIds, ["m-upsert-1"]);
    assert.deepEqual(syncResponse.rejectedMutations, []);
    assert.equal(syncResponse.pullCursor, "1");
    assert.equal(syncResponse.serverRevision, "1");
    assert.equal(syncResponse.changes.pages.length, 1);
    assert.deepEqual(syncResponse.changes.pages[0], page);
    assert.deepEqual(syncResponse.changes.pageServerRevisions, {
      [page.id]: "1"
    });
    assert.deepEqual(syncResponse.changes.entries, page.entries);
    assert.deepEqual(syncResponse.changes.deletedEntityIds, []);
  });
});

test("rejects stale revisions for an existing logbook page", async () => {
  await withTestServer(async (baseUrl) => {
    const token = await registerPilot(baseUrl, 'pilot2@test.com', 'password123');
    const page = createPage("page-stale");

    await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-upsert-1",
          entityName: "logbookPage",
          entityId: page.id,
          operation: "upsert",
          occurredAt: "2026-03-15T10:00:00.000Z",
          baseServerRevision: null,
          payload: page
        }
      ]
    } satisfies SyncRequest, token);

    const updatedPage = {
      ...page,
      sheetNumber: page.sheetNumber + 1
    };

    const updateResponse = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-upsert-2",
          entityName: "logbookPage",
          entityId: updatedPage.id,
          operation: "upsert",
          occurredAt: "2026-03-15T10:05:00.000Z",
          baseServerRevision: "1",
          payload: updatedPage
        }
      ]
    } satisfies SyncRequest, token);

    assert.equal(updateResponse.response.status, 201);

    const staleResponse = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-upsert-3",
          entityName: "logbookPage",
          entityId: updatedPage.id,
          operation: "upsert",
          occurredAt: "2026-03-15T10:10:00.000Z",
          baseServerRevision: "1",
          payload: {
            ...updatedPage,
            year: updatedPage.year + 1
          }
        }
      ]
    } satisfies SyncRequest, token);

    const syncResponse = staleResponse.body as unknown as SyncResponse;
    assert.equal(staleResponse.response.status, 201);
    assert.deepEqual(syncResponse.acceptedMutationIds, []);
    assert.deepEqual(syncResponse.rejectedMutations, [
      {
        mutationId: "m-upsert-3",
        reason: "stale_base_revision"
      }
    ]);
    assert.equal(syncResponse.pullCursor, "2");
    assert.equal(syncResponse.serverRevision, "2");
    assert.equal(syncResponse.changes.pageServerRevisions[updatedPage.id], "2");
  });
});

test("rejects unsupported flightEntry mutations in v1", async () => {
  await withTestServer(async (baseUrl) => {
    const token = await registerPilot(baseUrl, 'pilot3@test.com', 'password123');
    const page = createPage("page-flight-entry");
    const entry = page.entries[0];
    assert.ok(entry);

    const { response, body } = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-entry-1",
          entityName: "flightEntry",
          entityId: entry.id,
          operation: "upsert",
          occurredAt: "2026-03-15T11:00:00.000Z",
          baseServerRevision: null,
          payload: entry
        }
      ]
    } satisfies SyncRequest, token);

    const syncResponse = body as unknown as SyncResponse;
    assert.equal(response.status, 201);
    assert.deepEqual(syncResponse.acceptedMutationIds, []);
    assert.deepEqual(syncResponse.rejectedMutations, [
      {
        mutationId: "m-entry-1",
        reason: "unsupported_entity_in_v1"
      }
    ]);
    assert.equal(syncResponse.pullCursor, "0");
    assert.deepEqual(syncResponse.changes.pageServerRevisions, {});
  });
});

test("returns 400 when a logbook page payload fails schema validation", async () => {
  await withTestServer(async (baseUrl) => {
    const token = await registerPilot(baseUrl, 'pilot4@test.com', 'password123');

    const { response, body } = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-invalid-page",
          entityName: "logbookPage",
          entityId: "page-invalid",
          operation: "upsert",
          occurredAt: "2026-03-15T12:00:00.000Z",
          baseServerRevision: null,
          payload: {
            id: "page-invalid",
            year: 1800,
            entries: []
          }
        }
      ]
    }, token);

    assert.equal(response.status, 400);
    assert.equal(body.message, "sync_request_validation_failed");
    assert.ok(body.issues);
  });
});

test("accepts deletes and returns them on later pulls", async () => {
  await withTestServer(async (baseUrl) => {
    const token = await registerPilot(baseUrl, 'pilot5@test.com', 'password123');
    const page = createPage("page-delete");

    const createResult = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-create-delete-page",
          entityName: "logbookPage",
          entityId: page.id,
          operation: "upsert",
          occurredAt: "2026-03-15T13:00:00.000Z",
          baseServerRevision: null,
          payload: page
        }
      ]
    } satisfies SyncRequest, token);

    const createdSyncResponse = createResult.body as unknown as SyncResponse;
    assert.equal(createResult.response.status, 201);
    assert.equal(createdSyncResponse.pullCursor, "1");
    assert.equal(createdSyncResponse.serverRevision, "1");
    assert.deepEqual(createdSyncResponse.changes.pageServerRevisions, {
      [page.id]: "1"
    });

    const deleteResult = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-delete-page",
          entityName: "logbookPage",
          entityId: page.id,
          operation: "delete",
          occurredAt: "2026-03-15T13:05:00.000Z",
          baseServerRevision: "1",
          payload: {
            deletedAt: "2026-03-15T13:05:00.000Z"
          }
        }
      ]
    } satisfies SyncRequest, token);

    const deletedSyncResponse = deleteResult.body as unknown as SyncResponse;
    assert.equal(deleteResult.response.status, 201);
    assert.deepEqual(deletedSyncResponse.acceptedMutationIds, ["m-delete-page"]);
    assert.equal(deletedSyncResponse.pullCursor, "2");
    assert.deepEqual(deletedSyncResponse.changes.pageServerRevisions, {});

    const pullResult = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: "1",
      mutations: []
    } satisfies SyncRequest, token);

    const pullSyncResponse = pullResult.body as unknown as SyncResponse;
    assert.equal(pullResult.response.status, 201);
    assert.deepEqual(pullSyncResponse.acceptedMutationIds, []);
    assert.deepEqual(pullSyncResponse.rejectedMutations, []);
    assert.deepEqual(pullSyncResponse.changes.pages, []);
    assert.deepEqual(pullSyncResponse.changes.pageServerRevisions, {});
    assert.deepEqual(pullSyncResponse.changes.entries, []);
    assert.deepEqual(pullSyncResponse.changes.deletedEntityIds, [page.id]);
    assert.equal(pullSyncResponse.pullCursor, "2");
  });
});

test("returns the latest page revision for pulled pages after multiple updates", async () => {
  await withTestServer(async (baseUrl) => {
    const token = await registerPilot(baseUrl, 'pilot6@test.com', 'password123');
    const page = createPage("page-revision-tracking");

    await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-page-revision-create",
          entityName: "logbookPage",
          entityId: page.id,
          operation: "upsert",
          occurredAt: "2026-03-15T14:00:00.000Z",
          baseServerRevision: null,
          payload: page
        }
      ]
    } satisfies SyncRequest, token);

    const updatedPage = {
      ...page,
      sheetNumber: page.sheetNumber + 1
    };

    const updateResult = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: "1",
      mutations: [
        {
          mutationId: "m-page-revision-update",
          entityName: "logbookPage",
          entityId: updatedPage.id,
          operation: "upsert",
          occurredAt: "2026-03-15T14:05:00.000Z",
          baseServerRevision: "1",
          payload: updatedPage
        }
      ]
    } satisfies SyncRequest, token);

    const syncResponse = updateResult.body as unknown as SyncResponse;
    assert.equal(updateResult.response.status, 201);
    assert.equal(syncResponse.pullCursor, "2");
    assert.equal(syncResponse.serverRevision, "2");
    assert.deepEqual(syncResponse.changes.pages, [updatedPage]);
    assert.deepEqual(syncResponse.changes.pageServerRevisions, {
      [updatedPage.id]: "2"
    });
  });
});

test("returns 401 when sync called without token", async () => {
  await withTestServer(async (baseUrl) => {
    const page = createPage("page-no-auth");
    const { response } = await postSync(baseUrl, {
      deviceId: "test-device",
      pullCursor: null,
      mutations: [
        {
          mutationId: "m-no-auth",
          entityName: "logbookPage",
          entityId: page.id,
          operation: "upsert",
          occurredAt: "2026-03-15T10:00:00.000Z",
          baseServerRevision: null,
          payload: page
        }
      ]
    } satisfies SyncRequest);

    assert.equal(response.status, 401);
  });
});