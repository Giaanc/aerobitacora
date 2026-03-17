import { Inject, Injectable } from "@nestjs/common";
import {
  syncResponseSchema,
  type Logbook,
  type LogbookPage,
  type SyncDeletePayload,
  type SyncRequest,
  type SyncResponse
} from "@aerobitacora/shared";
import type { ISyncStore } from "./sync-store.interface";
import { SYNC_STORE } from "./sync-store.interface";

@Injectable()
export class SyncService {
  private readonly store: ISyncStore;

  public constructor(@Inject(SYNC_STORE) store: ISyncStore) {
    this.store = store;
  }

  public async sync(request: SyncRequest, pilotId: string): Promise<SyncResponse> {
    const acceptedMutationIds: string[] = [];
    const rejectedMutations: SyncResponse["rejectedMutations"] = [];

    for (const mutation of request.mutations) {
      if (mutation.entityName === "flightEntry") {
        rejectedMutations.push({
          mutationId: mutation.mutationId,
          reason: "unsupported_entity_in_v1"
        });
        continue;
      }

      if (!(await this.store.validateBaseRevision(mutation, pilotId))) {
        rejectedMutations.push({
          mutationId: mutation.mutationId,
          reason: "stale_base_revision"
        });
        continue;
      }

      if (!("id" in mutation.payload) || mutation.payload.id !== mutation.entityId) {
        if (mutation.operation !== "delete") {
          rejectedMutations.push({
            mutationId: mutation.mutationId,
            reason: "entity_id_payload_mismatch"
          });
          continue;
        }
      }

      if (mutation.entityName === "logbook") {
        if (mutation.operation === "upsert") {
          await this.store.applyLogbookUpsert(mutation.payload as Logbook, mutation.occurredAt, pilotId);
        } else {
          await this.store.applyLogbookDelete(mutation.entityId, pilotId);
        }
        acceptedMutationIds.push(mutation.mutationId);
        continue;
      }

      if (mutation.operation === "upsert") {
        await this.store.applyPageUpsert(mutation.payload as LogbookPage, mutation.occurredAt, pilotId);
        acceptedMutationIds.push(mutation.mutationId);
        continue;
      }

      await this.store.applyPageDelete(
        mutation.entityId,
        (mutation.payload as SyncDeletePayload).deletedAt,
        pilotId
      );
      acceptedMutationIds.push(mutation.mutationId);
    }

    const serverRevision = await this.store.getServerRevision(pilotId);

    const serverRevisionStr = String(serverRevision);

    return syncResponseSchema.parse({
      acceptedMutationIds,
      rejectedMutations,
      pullCursor: serverRevisionStr,
      serverRevision: serverRevisionStr,
      changes: await this.store.getChangesSinceCursor(request.pullCursor, pilotId)
    }) as SyncResponse;
  }
}
