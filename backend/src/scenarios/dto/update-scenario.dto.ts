import { PartialType } from '@nestjs/swagger';
import { CreateScenarioDto } from './create-scenario.dto';
import { IsBoolean, IsOptional } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateScenarioDto extends PartialType(CreateScenarioDto) {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
