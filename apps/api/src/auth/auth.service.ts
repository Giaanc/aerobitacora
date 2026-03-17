import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PILOT_STORE, type IPilotStore, type StoredPilot } from './pilot-store.interface';

export interface JwtPayload {
  sub: string;
  email: string;
}

export interface AuthTokenResponse {
  pilotId: string;
  email: string;
  name: string | null;
  token: string;
}

@Injectable()
export class AuthService {
  private readonly pilotStore: IPilotStore;
  private readonly jwtService: JwtService;

  constructor(
    @Inject(PILOT_STORE) pilotStore: IPilotStore,
    @Inject(JwtService) jwtService: JwtService,
  ) {
    this.pilotStore = pilotStore;
    this.jwtService = jwtService;
  }

  async register(
    email: string,
    password: string,
    name?: string,
    licenseNumber?: string,
  ): Promise<AuthTokenResponse> {
    const existing = await this.pilotStore.findByEmail(email);
    if (existing) throw new ConflictException('email_already_registered');

    const passwordHash = await bcrypt.hash(password, 10);
    const now = new Date().toISOString();
    const pilot = await this.pilotStore.create({
      email,
      passwordHash,
      name: name ?? null,
      licenseNumber: licenseNumber ?? null,
      createdAt: now,
      updatedAt: now,
    });

    return this.buildTokenResponse(pilot);
  }

  async login(email: string, password: string): Promise<AuthTokenResponse> {
    const pilot = await this.pilotStore.findByEmail(email);
    if (!pilot) throw new UnauthorizedException('invalid_credentials');

    const valid = await bcrypt.compare(password, pilot.passwordHash);
    if (!valid) throw new UnauthorizedException('invalid_credentials');

    return this.buildTokenResponse(pilot);
  }

  private buildTokenResponse(pilot: StoredPilot): AuthTokenResponse {
    const payload: JwtPayload = { sub: pilot.id, email: pilot.email };
    return {
      pilotId: pilot.id,
      email: pilot.email,
      name: pilot.name,
      token: this.jwtService.sign(payload),
    };
  }
}
