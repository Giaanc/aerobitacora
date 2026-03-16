import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import type { IPilotStore, StoredPilot } from './pilot-store.interface';

@Injectable()
export class PrismaPilotStore implements IPilotStore {
  private readonly prisma: PrismaService;

  constructor(@Inject(PrismaService) prisma: PrismaService) {
    this.prisma = prisma;
  }

  async findByEmail(email: string): Promise<StoredPilot | null> {
    return this.prisma.pilot.findUnique({ where: { email } }) as Promise<StoredPilot | null>;
  }

  async findById(id: string): Promise<StoredPilot | null> {
    return this.prisma.pilot.findUnique({ where: { id } }) as Promise<StoredPilot | null>;
  }

  async create(data: Omit<StoredPilot, 'id'>): Promise<StoredPilot> {
    return this.prisma.pilot.create({ data }) as Promise<StoredPilot>;
  }
}
