import { Injectable } from "@nestjs/common";
import {
  syncResponseSchema,
  type LogbookPage,
  type SyncDeletePayload,
  type SyncRequest,
  type SyncResponse
} from "@aerobitacora/shared";
import { InMemorySyncStore } from "./sync.store";

@Injectable()
export class SyncService {
  private readonly store = new InMemorySyncStore();

  public sync(request: SyncRequest): SyncResponse {
    const acceptedMutationIds: string[] = [];
    const rejectedMutations: SyncResponse["rejectedMutations"] = [];

    for (const mutation of request.mutations) {
      if (mutation.entityName !== "logbookPage") {
        rejectedMutations.push({
          mutationId: mutation.mutationId,
          reason: "unsupported_entity_in_v1"
        });
        continue;
      }

      if (!this.store.validateBaseRevision(mutation)) {
        rejectedMutations.push({
          mutationId: mutation.mutationId,
          reason: "stale_base_revision"
        });
        continue;
      }

      if (mutation.operation === "upsert") {
        if (!("id" in mutation.payload) || mutation.payload.id !== mutation.entityId) {
          rejectedMutations.push({
            mutationId: mutation.mutationId,
            reason: "entity_id_payload_mismatch"
          });
          continue;
        }

        this.store.applyPageUpsert(mutation.payload as LogbookPage, mutation.occurredAt);
        acceptedMutationIds.push(mutation.mutationId);
        continue;
      }

      this.store.applyPageDelete(
        mutation.entityId,
        (mutation.payload as SyncDeletePayload).deletedAt
      );
      acceptedMutationIds.push(mutation.mutationId);
    }

    const serverRevision = this.store.getServerRevision();

    return syncResponseSchema.parse({
      acceptedMutationIds,
      rejectedMutations,
      pullCursor: serverRevision,
      serverRevision,
      changes: this.store.getChangesSinceCursor(request.pullCursor)
    }) as SyncResponse;
  }
}
