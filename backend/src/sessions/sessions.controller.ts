import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { SessionsService } from './sessions.service';
import {
  CreateSessionDto,
  AddTranscriptEntryDto,
  CompleteSessionDto,
} from './dto/create-session.dto';
import { SessionStatus } from './schemas/session.schema';

@ApiTags('sessions')
@Controller('sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post()
  @ApiOperation({ summary: 'פתח סשן סימולציה חדש' })
  create(@Body() dto: CreateSessionDto) {
    return this.sessionsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'קבל סשנים (עם פילטרים)' })
  @ApiQuery({ name: 'agentId', required: false })
  @ApiQuery({ name: 'scenarioId', required: false })
  @ApiQuery({ name: 'status', required: false, enum: SessionStatus })
  findAll(
    @Query('agentId') agentId?: string,
    @Query('scenarioId') scenarioId?: string,
    @Query('status') status?: SessionStatus,
  ) {
    return this.sessionsService.findAll({ agentId, scenarioId, status });
  }

  @Get(':id')
  @ApiOperation({ summary: 'קבל סשן מלא כולל transcript' })
  findOne(@Param('id') id: string) {
    return this.sessionsService.findOne(id);
  }

  @Get('agent/:agentId')
  @ApiOperation({ summary: 'קבל כל הסשנים של נציג מסוים' })
  findByAgent(@Param('agentId') agentId: string) {
    return this.sessionsService.findByAgent(agentId);
  }

  @Patch(':id/transcript')
  @ApiOperation({ summary: 'הוסף שורה ל-transcript (agent או customer)' })
  addTranscript(@Param('id') id: string, @Body() dto: AddTranscriptEntryDto) {
    return this.sessionsService.addTranscriptEntry(id, dto);
  }

  @Patch(':id/complete')
  @ApiOperation({ summary: 'סיים סשן ושמור recording URL' })
  complete(@Param('id') id: string, @Body() dto: CompleteSessionDto) {
    return this.sessionsService.complete(id, dto);
  }

  @Patch(':id/abandon')
  @ApiOperation({ summary: 'נטוש סשן (נציג עזב באמצע)' })
  abandon(@Param('id') id: string) {
    return this.sessionsService.abandon(id);
  }
}
