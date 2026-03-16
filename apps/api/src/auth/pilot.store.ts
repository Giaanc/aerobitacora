import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { IPilotStore, StoredPilot } from './pilot-store.interface';

@Injectable()
export class InMemoryPilotStore implements IPilotStore {
  private readonly pilots = new Map<string, StoredPilot>();

  async findByEmail(email: string): Promise<StoredPilot | null> {
    for (const pilot of this.pilots.values()) {
      if (pilot.email === email) return pilot;
    }
    return null;
  }

  async findById(id: string): Promise<StoredPilot | null> {
    return this.pilots.get(id) ?? null;
  }

  async create(data: Omit<StoredPilot, 'id'>): Promise<StoredPilot> {
    const pilot: StoredPilot = { id: randomUUID(), ...data };
    this.pilots.set(pilot.id, pilot);
    return pilot;
  }
}
