import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsEnum,
  IsNumber,
  ValidateNested,
  IsObject,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CustomerDataDto {
  @ApiProperty({ example: 'ישראל ישראלי' })
  @IsString()
  customerName: string;

  @ApiProperty({ example: '123456782' })
  @IsString()
  idNumber: string;

  @ApiProperty({ example: '12345678' })
  @IsString()
  policyNumber: string;

  @ApiPropertyOptional({ example: 'רחוב הרצל 3, תל אביב' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: '050-1234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  extraFields?: Record<string, string>;
}

export class VoiceConfigDto {
  @ApiPropertyOptional({ enum: ['alloy', 'echo', 'shimmer', 'ash', 'coral', 'sage', 'verse', 'ballad'] })
  @IsOptional()
  @IsString()
  voice?: string;

  @ApiPropertyOptional({ example: 'דבר בטון כועס ומתוסכל, אבל לא גס רוח.' })
  @IsOptional()
  @IsString()
  toneInstructions?: string;

  @ApiPropertyOptional({ example: 0.8, minimum: 0, maximum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  temperature?: number;
}

export class EvaluationCriterionDto {
  @ApiProperty({ example: 'empathy' })
  @IsString()
  key: string;

  @ApiProperty({ example: 'אמפתיה ללקוח' })
  @IsString()
  label: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsNumber()
  weight?: number;
}

export class CreateScenarioDto {
  @ApiProperty({ example: 'תביעה - נזק לרכב' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'לקוח מתקשר על נזק לרכב שלא טופל' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: 'claims' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ enum: ['easy', 'medium', 'hard'] })
  @IsOptional()
  @IsEnum(['easy', 'medium', 'hard'])
  difficulty?: string;

  @ApiProperty({
    description: 'Fixed system prompt - general behavior rules',
    example: 'אתה משחק תפקיד של לקוח של ביטוח ישיר. עליך לדבר בעברית...',
  })
  @IsString()
  systemPrompt: string;

  @ApiProperty({
    description: 'Dynamic scenario context - injected per scenario',
    example: 'אתה ישראל ישראלי, יש לך ביטוח מקיף לרכב...',
  })
  @IsString()
  scenarioContext: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['אם הנציג מתנצל → הגב בחמימות', 'אם הנציג מסרב → הפוך יותר תובעני'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  behaviorRules?: string[];

  @ApiPropertyOptional({ example: 'פוליסה 12345678 כוללת כיסוי לנזק עצמי עד 50,000 ₪...' })
  @IsOptional()
  @IsString()
  knowledgeBase?: string;

  @ApiProperty({ type: CustomerDataDto })
  @ValidateNested()
  @Type(() => CustomerDataDto)
  customerData: CustomerDataDto;

  @ApiPropertyOptional({ type: [EvaluationCriterionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EvaluationCriterionDto)
  evaluationCriteria?: EvaluationCriterionDto[];

  @ApiPropertyOptional({ type: VoiceConfigDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => VoiceConfigDto)
  voiceConfig?: VoiceConfigDto;

  @ApiPropertyOptional({ type: [String], example: ['תביעות', 'כועס'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
