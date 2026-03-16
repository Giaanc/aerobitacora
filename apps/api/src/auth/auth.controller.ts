import { BadRequestException, Body, Controller, HttpCode, Inject, Post } from '@nestjs/common';
import { AuthService } from './auth.service';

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

  constructor(@Inject(AuthService) authService: AuthService) {
    this.authService = authService;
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
}
