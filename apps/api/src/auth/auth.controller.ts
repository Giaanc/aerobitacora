import { Body, Controller, Get, HttpCode, Inject, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { Throttle } from '@nestjs/throttler';
import { AuthService, type JwtPayload } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PILOT_STORE, type IPilotStore } from './pilot-store.interface';
import { RegisterDto, LoginDto } from './auth.dto';

@Controller('auth')
export class AuthController {
  private readonly authService: AuthService;
  private readonly pilotStore: IPilotStore;

  constructor(
    @Inject(AuthService) authService: AuthService,
    @Inject(PILOT_STORE) pilotStore: IPilotStore,
  ) {
    this.authService = authService;
    this.pilotStore = pilotStore;
  }

  @Post('register')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  async register(@Body() body: RegisterDto) {
    return this.authService.register(body.email, body.password, body.name, body.licenseNumber);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  async login(@Body() body: LoginDto) {
    return this.authService.login(body.email, body.password);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: Request) {
    const { sub, email } = (req as Request & { pilot: JwtPayload }).pilot;
    const pilot = await this.pilotStore.findById(sub);
    return {
      pilotId: sub,
      email,
      name: pilot?.name ?? null,
    };
  }
}
