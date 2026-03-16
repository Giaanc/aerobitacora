import { Injectable } from "@nestjs/common";
import { futureSyncContract } from "@aerobitacora/shared";

@Injectable()
export class AppService {
  public getHealth() {
    return {
      ok: true,
      service: "api",
      syncEndpoint: futureSyncContract.endpoint,
      strategy: futureSyncContract.strategy
    };
  }
}
