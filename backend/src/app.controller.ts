import { Controller, Get, Post, Body, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { AppService } from './app.service';

class LoginDto {
  @IsString()
  password: string;
}

@ApiTags('auth')
@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Post('auth/dashboard')
  @ApiOperation({ summary: 'אימות מנהל לדשבורד' })
  dashboardLogin(@Body() dto: LoginDto) {
    const expected = this.config.get<string>('DASHBOARD_PASSWORD') ?? 'admin1234';
    if (dto.password !== expected) {
      throw new UnauthorizedException('סיסמה שגויה');
    }
    return { ok: true };
  }
}
