import { Controller, Get, Patch, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, IsIn, Min, Max } from 'class-validator';
import { SettingsService } from './settings.service';

class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  @IsIn(['gpt-4o-realtime-preview', 'gpt-4o-mini-realtime-preview'])
  realtimeModel?: string;

  @IsOptional()
  @IsString()
  @IsIn(['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'])
  feedbackModel?: string;

  @IsOptional()
  @IsString()
  @IsIn(['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo'])
  adaptiveScenarioModel?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  passingScore?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  vadThreshold?: number;

  @IsOptional()
  @IsNumber()
  @Min(300)
  @Max(5000)
  silenceDurationMs?: number;
}

@ApiTags('settings')
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'קבל הגדרות מערכת' })
  get() {
    return this.settingsService.get();
  }

  @Patch()
  @ApiOperation({ summary: 'עדכן הגדרות מערכת (מנהל בלבד)' })
  update(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.update(dto);
  }
}
