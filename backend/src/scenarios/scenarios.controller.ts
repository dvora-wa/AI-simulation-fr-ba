import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam } from '@nestjs/swagger';
import { ScenariosService } from './scenarios.service';
import { CreateScenarioDto } from './dto/create-scenario.dto';
import { UpdateScenarioDto } from './dto/update-scenario.dto';

@ApiTags('scenarios')
@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenariosService: ScenariosService) {}

  @Post()
  @ApiOperation({ summary: 'צור תסריט חדש' })
  create(@Body() dto: CreateScenarioDto) {
    // TODO: get createdBy from JWT auth guard
    return this.scenariosService.create(dto, 'system');
  }

  @Get()
  @ApiOperation({ summary: 'קבל את כל התסריטים (עם פילטרים אופציונליים)' })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'difficulty', required: false, enum: ['easy', 'medium', 'hard'] })
  @ApiQuery({ name: 'isActive', required: false, type: Boolean })
  @ApiQuery({ name: 'tags', required: false, type: [String] })
  findAll(
    @Query('category') category?: string,
    @Query('difficulty') difficulty?: string,
    @Query('isActive') isActive?: string,
    @Query('tags') tags?: string | string[],
  ) {
    return this.scenariosService.findAll({
      category,
      difficulty,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      tags: tags ? (Array.isArray(tags) ? tags : [tags]) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'קבל תסריט לפי ID' })
  @ApiParam({ name: 'id' })
  findOne(@Param('id') id: string) {
    return this.scenariosService.findOne(id);
  }

  @Get(':id/prompt')
  @ApiOperation({ summary: 'קבל את הפרומפט המלא המוכן לשליחה ל-OpenAI' })
  async getFullPrompt(@Param('id') id: string) {
    const scenario = await this.scenariosService.findOne(id);
    const prompt = this.scenariosService.buildFullPrompt(scenario);
    return { prompt, scenarioId: id, version: scenario.version };
  }

  @Put(':id')
  @ApiOperation({ summary: 'עדכן תסריט (מעלה גרסה אם שינה פרומפט)' })
  update(@Param('id') id: string, @Body() dto: UpdateScenarioDto) {
    return this.scenariosService.update(id, dto);
  }

  @Patch(':id/toggle-active')
  @ApiOperation({ summary: 'הפעל / השבת תסריט' })
  toggleActive(@Param('id') id: string) {
    return this.scenariosService.toggleActive(id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'מחק תסריט' })
  remove(@Param('id') id: string) {
    return this.scenariosService.remove(id);
  }
}
