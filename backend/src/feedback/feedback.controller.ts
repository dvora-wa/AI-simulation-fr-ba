import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsString, IsArray, ValidateNested, IsNumber, IsOptional, IsObject } from 'class-validator';
import { Type } from 'class-transformer';
import { FeedbackService } from './feedback.service';

class EvalCriterionDto {
  @IsString() key: string;
  @IsString() label: string;
  @IsNumber() weight: number;
}

class TranscriptEntryDto {
  @IsString() role: string;
  @IsString() text: string;
  @IsOptional() @IsObject() emotions?: Record<string, number>;
}

class GenerateFeedbackDto {
  @IsString() sessionId: string;
  @IsString() agentId: string;
  @IsString() scenarioId: string;
  @IsString() scenarioName: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvalCriterionDto)
  evaluationCriteria: EvalCriterionDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TranscriptEntryDto)
  transcript: TranscriptEntryDto[];
}

@ApiTags('feedback')
@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Post('generate')
  @ApiOperation({ summary: 'צור משוב אוטומטי עם GPT לאחר סיום סשן' })
  generate(@Body() dto: GenerateFeedbackDto) {
    return this.feedbackService.generate(dto);
  }

  @Get('session/:sessionId')
  @ApiOperation({ summary: 'קבל משוב לפי session ID' })
  findBySession(@Param('sessionId') sessionId: string) {
    return this.feedbackService.findBySession(sessionId);
  }

  @Get('agent/:agentId')
  @ApiOperation({ summary: 'קבל כל המשובים של נציג מסוים' })
  findByAgent(@Param('agentId') agentId: string) {
    return this.feedbackService.findByAgent(agentId);
  }
}
