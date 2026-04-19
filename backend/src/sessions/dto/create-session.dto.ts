import { IsMongoId, IsOptional, IsNumber, IsString, IsIn, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateSessionDto {
  @ApiProperty({ example: '665f1a2b3c4d5e6f7a8b9c0d' })
  @IsMongoId()
  agentId: string;

  @ApiProperty({ example: '665f1a2b3c4d5e6f7a8b9c0e' })
  @IsMongoId()
  scenarioId: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  scenarioVersion?: number;
}

export class AddTranscriptEntryDto {
  @ApiProperty({ enum: ['agent', 'customer'] })
  @IsIn(['agent', 'customer'])
  role: 'agent' | 'customer';

  @ApiProperty({ example: 'שלום, אני רוצה לדעת מה קורה עם התביעה שלי' })
  @IsString()
  text: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  emotions?: Record<string, number>;
}

export class CompleteSessionDto {
  @ApiPropertyOptional({ example: 'recordings/session-abc123.wav' })
  @IsOptional()
  @IsString()
  recordingUrl?: string;
}
