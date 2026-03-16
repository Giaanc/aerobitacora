import { BadRequestException, Body, Controller, Get, HttpCode, Inject, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService, type JwtPayload } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PILOT_STORE, type IPilotStore } from './pilot-store.interface';

interface RegisterBody {
  email: string;
  password: string;
  name?: string;
  licenseNumber?: string;
}

interface LoginBody {
  email: string;
  password: string;
}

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
  async register(@Body() body: RegisterBody) {
    if (!body.email || !body.password) {
      throw new BadRequestException('email_and_password_required');
    }
    return this.authService.register(body.email, body.password, body.name, body.licenseNumber);
  }

  @Post('login')
  @HttpCode(200)
  async login(@Body() body: LoginBody) {
    if (!body.email || !body.password) {
      throw new BadRequestException('email_and_password_required');
    }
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
