import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PILOT_STORE } from './pilot-store.interface';
import { PrismaPilotStore } from './prisma-pilot.store';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [
    DatabaseModule,
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'dev-secret-change-in-production',
      signOptions: { expiresIn: (process.env.JWT_EXPIRATION ?? '7d') as unknown as `${number}d` },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtAuthGuard,
    { provide: PILOT_STORE, useClass: PrismaPilotStore },
  ],
  exports: [JwtAuthGuard, JwtModule],
})
export class AuthModule {}
