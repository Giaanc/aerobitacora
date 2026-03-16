export interface StoredPilot {
  id: string;
  email: string;
  passwordHash: string;
  name: string | null;
  licenseNumber: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IPilotStore {
  findByEmail(email: string): Promise<StoredPilot | null>;
  findById(id: string): Promise<StoredPilot | null>;
  create(pilot: Omit<StoredPilot, 'id'>): Promise<StoredPilot>;
}

export const PILOT_STORE = Symbol('PILOT_STORE');
