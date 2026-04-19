import { Controller, Get, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsString, IsArray } from 'class-validator';
import { AiService } from './ai.service';

class RealtimeSessionDto {
  @IsString()
  voice: string;

  @IsString()
  instructions: string;
}

class AdaptiveScenarioDto {
  @IsString()
  originalScenarioName: string;

  @IsArray()
  weakAreas: string[];

  @IsString()
  agentName: string;
}

// AI endpoints are expensive — limit to 10 requests per minute per IP
@Throttle({ default: { ttl: 60000, limit: 10 } })
@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('models')
  @ApiOperation({ summary: 'קבל רשימת מודלים זמינים מ-OpenRouter עם מחירים' })
  getModels() {
    return this.aiService.getModels();
  }

  @Post('realtime/session')
  @ApiOperation({
    summary: 'קבל ephemeral key ל-OpenAI Realtime API (Frontend שולח קול ישירות)',
  })
  getRealtimeSession(@Body() dto: RealtimeSessionDto) {
    return this.aiService.getRealtimeEphemeralKey(dto.voice, dto.instructions);
  }

  @Post('adaptive-scenario')
  @ApiOperation({ summary: 'צור תסריט מותאם אישית לנציג שנכשל (bonus feature)' })
  generateAdaptive(@Body() dto: AdaptiveScenarioDto) {
    return this.aiService.generateAdaptiveScenario(dto);
  }
}
